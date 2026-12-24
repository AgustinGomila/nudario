/**
 * run.mjs — Pruebas de la app en Chrome sin ventana, sin dependencias (Node 22+ y Chrome).
 *
 *   node .claude/skills/test-app/run.mjs [prueba…] [opciones]
 *
 * Corre cada prueba dos veces, sobre la copia de trabajo y sobre una revisión de git, y
 * muestra qué cambió. No hay referencias guardadas: la base es siempre código que se puede
 * volver a correr.
 *
 * prueba           nombre de cases/<nombre>.js o ruta a un .js; sin ninguna, todas
 * --against REV    base de la comparación (HEAD)
 * --no-base        solo la copia de trabajo, sin comparar
 * --screenshots D  carpeta de las capturas (por defecto, una en la carpeta temporal)
 * --list           muestra las pruebas
 *
 * Sale con 1 si hay errores o diferencias. Chrome: se busca en las rutas habituales o en
 * CHROME_PATH.
 */
import {execFile, spawn} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {basename, extname, join, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs, promisify} from 'node:util';
import {gunzipSync} from 'node:zlib';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const ROOT = resolve(HERE, '../../..');
const git = (...args) => promisify(execFile)('git', ['-C', ROOT, ...args], {encoding: 'buffer', maxBuffer: 1 << 28});
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

/** Chromes a la vez: cada prueba usa GPU, y más de 4 se estorban. */
const PARALLEL = 4;
const TEST_TIMEOUT_MS = 90_000;
/**
 * Píxeles que pueden cambiar sin avisar. El mismo código contra sí mismo da hasta 437 distintos, siempre por un nivel
 * de color sobre 255: es ruido de la placa de video. Medido en una sola máquina.
 */
const TOLERANCE = 20, ONE_LEVEL_TOLERANCE = 1000;
const WINDOW_SIZE = '1600,900';

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
    '.wasm': 'application/wasm', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
    '.webmanifest': 'application/manifest+json',
};

const {values: op, positionals} = parseArgs({
    allowPositionals: true,
    options: {
        against: {type: 'string', default: 'HEAD'}, 'no-base': {type: 'boolean'},
        screenshots: {type: 'string'}, list: {type: 'boolean'},
    },
});

// =========================================
// SERVIDORES
// =========================================

/**
 * Sirve el repo desde `read(path)`, y esta carpeta en /__test/ (también para la base, que
 * puede no tenerla).
 * @returns {Promise<{url: string, close: () => void}>}
 */
async function serve(read, loose) {
    const server = createServer(async (req, res) => {
        const path = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
        try {
            if (path === 'favicon.ico') return res.writeHead(204).end();
            const body = path.startsWith('__test/loose/') ? readFileSync(loose[parseInt(basename(path), 10)])
                : path.startsWith('__test/') ? readDisk(HERE, path.slice('__test/'.length))
                    : await read(path).catch(() => missingPage(path, read));
            res.writeHead(200, {
                'Content-Type': MIME_TYPES[extname(path)] ?? 'application/octet-stream',
                'Cache-Control': 'no-store'
            });
            res.end(body);
        } catch {
            res.writeHead(404).end();
        }
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    return {
        url: `http://127.0.0.1:${server.address().port}/`,
        close: () => {
            server.close();
            server.closeAllConnections();
        },
    };
}

/** Como GitHub Pages, muestra 404.html en lugar de una página que no está; pero con un 200, que no es un error. */
function missingPage(path, read) {
    if (extname(path) !== '.html') throw new Error(`no existe ${path}`);
    return read('404.html');
}

function readDisk(root, path) {
    const file = resolve(root, path);
    if (!file.startsWith(resolve(root) + sep)) throw new Error('fuera de la carpeta');
    return readFileSync(file);
}

/** Lee del repositorio en una revisión, sin tocar la copia de trabajo ni el índice. */
function gitReader(revision) {
    const cache = new Map();
    return (path) => {
        if (!cache.has(path)) cache.set(path, git('show', `${revision}:${path}`).then(r => r.stdout));
        return cache.get(path);
    };
}

// =========================================
// CHROME
// =========================================

function findChrome() {
    const paths = [
        process.env.CHROME_PATH,
        ...[process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean)
            .flatMap(d => [join(d, 'Google/Chrome/Application/chrome.exe'),
                join(d, 'Microsoft/Edge/Application/msedge.exe')]),
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium',
    ];
    const path = paths.find(r => r && existsSync(r));
    if (!path) throw new Error('No encontré Chrome: indicá su ruta en CHROME_PATH');
    return path;
}

class Chrome {
    /** Un Chrome con perfil propio y vacío, en un puerto que elige él. */
    static async open() {
        const chrome = new Chrome();
        chrome.profile = mkdtempSync(join(tmpdir(), 'nudario-test-'));
        chrome.child = spawn(findChrome(), [
            '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${chrome.profile}`,
            `--window-size=${WINDOW_SIZE}`,
            '--no-first-run', '--no-default-browser-check', '--lang=es', 'about:blank',
        ], {stdio: 'ignore'});
        const file = join(chrome.profile, 'DevToolsActivePort');
        for (let i = 0; i < 100 && !chrome.port; i++) {
            await sleep(100);
            if (existsSync(file)) chrome.port = Number(readFileSync(file, 'utf8').split('\n')[0]);
        }
        if (!chrome.port) throw new Error('Chrome no abrió el puerto de depuración');
        const {webSocketDebuggerUrl} = await (await fetch(`http://127.0.0.1:${chrome.port}/json/version`)).json();
        chrome.browser = await Session.connect(webSocketDebuggerUrl);
        return chrome;
    }

    /** Pestaña en un contexto nuevo: sin localStorage ni caché de la anterior. */
    async openTab() {
        const {browserContextId} = await this.browser.request('Target.createBrowserContext');
        const {targetId} = await this.browser.request('Target.createTarget', {url: 'about:blank', browserContextId});
        const session = await Session.connect(`ws://127.0.0.1:${this.port}/devtools/page/${targetId}`);
        session.close = async () => {
            session.ws.close();
            await this.browser.request('Target.disposeBrowserContext', {browserContextId});
        };
        return session;
    }

    async close() {
        const end = new Promise(r => this.child.once('exit', r));
        this.browser?.request('Browser.close').catch(() => {
        });
        await Promise.race([end, sleep(3000)]);
        this.child.kill();
        // En Windows los procesos hijos sueltan el perfil un poco después
        try {
            rmSync(this.profile, {recursive: true, force: true, maxRetries: 10, retryDelay: 200});
        } catch { /* queda en la carpeta temporal */
        }
    }
}

/** Conexión del protocolo de DevTools. */
class Session {
    static async connect(url) {
        const s = new Session();
        s.ws = new WebSocket(url);
        s.id = 0;
        s.pending = new Map();
        s.onEvent = () => {
        };
        await new Promise((ok, bad) => {
            s.ws.addEventListener('open', ok, {once: true});
            s.ws.addEventListener('error', () => bad(new Error('No se pudo conectar con Chrome')), {once: true});
        });
        s.ws.addEventListener('message', ({data}) => {
            const m = JSON.parse(data);
            const p = s.pending.get(m.id);
            if (!p) return s.onEvent(m);
            s.pending.delete(m.id);
            if (m.error) p.bad(new Error(m.error.message)); else p.ok(m.result);
        });
        s.ws.addEventListener('close', () => s.pending.forEach(p => p.bad(new Error('Chrome cerró la conexión'))));
        return s;
    }

    request(method, params = {}) {
        return new Promise((ok, bad) => {
            this.pending.set(++this.id, {ok, bad});
            this.ws.send(JSON.stringify({id: this.id, method, params}));
        });
    }
}

/**
 * @returns {Promise<{output: Object|null, drawings: Object, errors: string[], screenshot: Buffer|null}>}
 */
async function run(chrome, url, {module, viewport, page}) {
    const errors = [];
    const p = await chrome.openTab();
    p.onEvent = ({method, params}) => {
        if (method === 'Runtime.exceptionThrown') {
            const d = params.exceptionDetails;
            errors.push(`excepción: ${d.exception?.description ?? d.text}`);
        } else if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
            errors.push(`console.error: ${params.args.map(a => a.value ?? a.description).join(' ')}`);
        } else if (method === 'Log.entryAdded' && params.entry.level === 'error') {
            errors.push(`${params.entry.text} ${params.entry.url ?? ''}`.trim());
        }
    };
    let clock;
    try {
        await Promise.all(['Runtime.enable', 'Log.enable', 'Page.enable'].map(m => p.request(m)));
        await p.request('Emulation.setFocusEmulationEnabled', {enabled: true});
        // Que la salida no dependa del tema de esta máquina
        await p.request('Emulation.setEmulatedMedia', {features: [{name: 'prefers-color-scheme', value: 'light'}]});
        if (viewport) {
            const [width, height] = viewport;
            await p.request('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile: true});
        }
        const loaded = new Promise(ok => {
            const previous = p.onEvent;
            p.onEvent = (m) => m.method === 'Page.loadEventFired' ? ok() : previous(m);
        });
        await p.request('Page.navigate', {url: `${url}${page}`});
        await loaded;
        const limit = new Promise((_, bad) => {
            clock = setTimeout(() => bad(new Error(`sin respuesta en ${TEST_TIMEOUT_MS / 1000} s`)), TEST_TIMEOUT_MS);
        });
        const {result, exceptionDetails} = await Promise.race([limit, p.request('Runtime.evaluate', {
            expression: `import('/__test/helper.js').then(m => m.run('${module}'))`,
            awaitPromise: true, returnByValue: true,
        })]);
        if (exceptionDetails) {
            errors.push(`la prueba falló: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
        }
        const {data} = await p.request('Page.captureScreenshot', {format: 'png'});
        return {output: null, drawings: {}, ...result?.value, errors, screenshot: Buffer.from(data, 'base64')};
    } catch (error) {
        errors.push(`la prueba no terminó: ${error.message}`);
        return {output: null, drawings: {}, errors, screenshot: null};
    } finally {
        clearTimeout(clock);
        await p.close().catch(() => {
        });
    }
}

// =========================================
// COMPARACIÓN
// =========================================

/** Objeto a líneas `path: value`, para comparar campo por campo. */
function flatten(value, path = '', out = new Map()) {
    if (value && typeof value === 'object') {
        for (const [k, v] of Object.entries(value)) flatten(v, path ? `${path}.${k}` : k, out);
    } else out.set(path, JSON.stringify(value));
    return out;
}

/** Píxeles que cambian entre dos dibujos, por un nivel de color y por más; null si son de otro tamaño. */
function differentPixels(a, b) {
    const [x, y] = [a, b].map(d => gunzipSync(Buffer.from(d, 'base64')));
    if (x.length !== y.length) return null;
    let oneLevel = 0, more = 0;
    for (let i = 0; i < x.length; i += 4) {
        let change = 0;
        for (let c = i; c < i + 4; c++) change = Math.max(change, Math.abs(x[c] - y[c]));
        if (change > 1) more++;
        else if (change) oneLevel++;
    }
    return {oneLevel, more, of: x.length / 4};
}

function differences(base, current) {
    const a = flatten(base.output), b = flatten(current.output);
    const out = [];
    for (const k of new Set([...a.keys(), ...b.keys()])) {
        const before = a.get(k), now = b.get(k);
        if (before === now) continue;
        const [da, db] = [base.drawings[a.has(k) && JSON.parse(before)], current.drawings[b.has(k) && JSON.parse(now)]];
        const px = da && db && differentPixels(da, db);
        if (px && px.more <= TOLERANCE && px.oneLevel <= ONE_LEVEL_TOLERANCE) continue;
        out.push(px ? `${k}: cambian ${px.more + px.oneLevel} píxeles de ${px.of}, ${px.oneLevel} por un nivel de color`
            : `${k}: ${before ?? '(no estaba)'} → ${now ?? '(ya no está)'}`);
    }
    return out;
}

/** Sin puerto ni posición en el código, que cambian entre versiones aunque el error sea el mismo. */
const comparable = (error) => error.replace(/http:\/\/127\.0\.0\.1:\d+\//g, '').replace(/:\d+:\d+/g, '');

const truncate = (lines, n = 25) => (
    lines.length > n ? [...lines.slice(0, n), `… y ${lines.length - n} más`] : lines);

// =========================================
// PROGRAMA
// =========================================

/** Tamaño de pantalla que pide una prueba, o null. Se lee del texto: el módulo es para la página. */
function viewportOf(file) {
    const m = /^export const viewport = \[(\d+), (\d+)\]/m.exec(readFileSync(file, 'utf8'));
    return m && [Number(m[1]), Number(m[2])];
}

/** Página en la que corre una prueba. */
function pageOf(file) {
    return /^export const page = '([^']+)'/m.exec(readFileSync(file, 'utf8'))?.[1] ?? 'index.html';
}

async function main() {
    const names = readdirSync(join(HERE, 'cases')).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)).sort();
    if (op.list) {
        for (const n of names) {
            const doc = /\/\*\* ?\n?\s*\*?\s*(.+)/.exec(readFileSync(join(HERE, 'cases', `${n}.js`), 'utf8'))?.[1]
                ?? '';
            console.log(`${n.padEnd(16)} ${doc.replace(/\s*\*\/$/, '')}`);
        }
        return 0;
    }

    const loose = [];
    const chosen = positionals.length ? positionals : names;
    const tests = chosen.map(n => {
        if (names.includes(n)) {
            const file = join(HERE, 'cases', `${n}.js`);
            return {
                name: n, module: `/__test/cases/${n}.js`, viewport: viewportOf(file),
                page: pageOf(file)
            };
        }
        if (!existsSync(n)) throw new Error(`No existe la prueba "${n}". Hay: ${names.join(', ')}`);
        loose.push(resolve(n));
        return {
            name: basename(n, '.js'), module: `/__test/loose/${loose.length - 1}.js`, viewport: viewportOf(n),
            page: pageOf(n)
        };
    });

    const compare = !op['no-base'];
    const versions = [{key: 'current', read: async (path) => readDisk(ROOT, path)}];
    if (compare) {
        const revision = String((await git('rev-parse', '--verify', `${op.against}^{commit}`)).stdout).trim();
        versions.unshift({key: 'base', read: gitReader(revision)});
        console.log(`Copia de trabajo contra ${op.against} (${revision.slice(0, 7)})`);
    }
    for (const v of versions) v.server = await serve(v.read, loose);

    const screenshots = resolve(op.screenshots ?? join(tmpdir(), 'nudario-screenshots'));
    mkdirSync(screenshots, {recursive: true});

    const queue = tests.flatMap(test => versions.map(v => ({test, v})));
    const results = new Map();
    const chromes = [];
    try {
        await Promise.all(Array.from({length: Math.min(PARALLEL, queue.length)}, async () => {
            const chrome = await Chrome.open();
            chromes.push(chrome);
            for (let t; (t = queue.shift());) {
                const r = await run(chrome, t.v.server.url, t.test);
                if (r.screenshot) writeFileSync(join(screenshots, `${t.test.name}-${t.v.key}.png`), r.screenshot);
                results.set(`${t.test.name}/${t.v.key}`, r);
            }
        }));
    } finally {
        await Promise.all(chromes.map(c => c.close()));
        for (const v of versions) v.server.close();
    }

    let failures = 0;
    for (const {name} of tests) {
        const current = results.get(`${name}/current`);
        const base = results.get(`${name}/base`);
        const known = new Set(base?.errors.map(comparable));
        // Si la prueba no llegó al final se muestra todo, también lo que falla igual en la base
        const errors = [...new Set(current.errors)].filter(e => !current.output || !known.has(comparable(e)));
        const previous = new Set(current.errors).size - errors.length;
        const changes = base?.output && current.output ? differences(base, current) : [];
        const bad = errors.length || changes.length || !current.output;
        if (bad) failures++;
        const state = errors.length || !current.output ? 'ERROR' : changes.length ? 'CAMBIÓ' : 'ok';
        console.log(`\n${state.padEnd(7)}${name}` +
            (base && !base.output ? '  (no corre en la base: sin comparar)' : '') +
            (previous ? `  (${previous} errores que ya estaban en la base)` : ''));
        for (const e of truncate(errors, 8)) console.log(`   ! ${e.split('\n').slice(0, 3).join('\n     ')}`);
        for (const c of truncate(changes)) console.log(`   ~ ${c}`);
        if (!base && current.output) console.log(JSON.stringify(current.output, null, 2).replace(/^/gm, '   '));
    }
    console.log(`\n${tests.length - failures} de ${tests.length} sin novedades. Capturas en ${screenshots}`);
    return failures ? 1 : 0;
}

try {
    process.exitCode = await main();
} catch (error) {
    console.error(error.stderr ? String(error.stderr).trim() : error.message);
    process.exitCode = 2;
}
