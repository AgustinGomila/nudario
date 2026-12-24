/**
 * probar.mjs — Pruebas de la app en Chrome sin ventana, sin dependencias (Node 22+ y Chrome).
 *
 *   node .claude/skills/probar-app/probar.mjs [prueba…] [opciones]
 *
 * Corre cada prueba dos veces, sobre la copia de trabajo y sobre una revisión de git, y
 * muestra qué cambió. No hay referencias guardadas: la base es siempre código que se puede
 * volver a correr.
 *
 * prueba       nombre de pruebas/<nombre>.js o ruta a un .js; sin ninguna, todas
 * --contra REV base de la comparación (HEAD)
 * --sin-base   solo la copia de trabajo, sin comparar
 * --capturas D carpeta de las capturas (por defecto, una en la carpeta temporal)
 * --lista      muestra las pruebas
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

const AQUI = fileURLToPath(new URL('.', import.meta.url));
const RAIZ = resolve(AQUI, '../../..');
const git = (...args) => promisify(execFile)('git', ['-C', RAIZ, ...args], {encoding: 'buffer', maxBuffer: 1 << 28});
const dormir = (ms) => new Promise(r => setTimeout(r, ms));

/** Chromes a la vez: cada prueba usa GPU, y más de 4 se estorban. */
const PARALELO = 4;
const TOPE_PRUEBA_MS = 90_000;
/**
 * Píxeles que pueden cambiar sin avisar. El mismo código contra sí mismo da hasta 437 distintos, siempre por un nivel
 * de color sobre 255: es ruido de la placa de video. Medido en una sola máquina.
 */
const TOLERANCIA = 20, TOLERANCIA_UN_NIVEL = 1000;
const VENTANA = '1600,900';

const TIPOS = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
    '.wasm': 'application/wasm', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
    '.webmanifest': 'application/manifest+json',
};

const {values: op, positionals} = parseArgs({
    allowPositionals: true,
    options: {
        contra: {type: 'string', default: 'HEAD'}, 'sin-base': {type: 'boolean'},
        capturas: {type: 'string'}, lista: {type: 'boolean'},
    },
});

// =========================================
// SERVIDORES
// =========================================

/**
 * Sirve el repo desde `leer(ruta)`, y esta carpeta en /__probar/ (también para la base, que
 * puede no tenerla).
 * @returns {Promise<{url: string, cerrar: () => void}>}
 */
async function servir(leer, sueltas) {
    const servidor = createServer(async (req, res) => {
        const ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
        try {
            if (ruta === 'favicon.ico') return res.writeHead(204).end();
            const cuerpo = ruta.startsWith('__probar/suelta/') ? readFileSync(sueltas[parseInt(basename(ruta), 10)])
                : ruta.startsWith('__probar/') ? leerDisco(AQUI, ruta.slice(9))
                    : await leer(ruta);
            res.writeHead(200, {
                'Content-Type': TIPOS[extname(ruta)] ?? 'application/octet-stream',
                'Cache-Control': 'no-store'
            });
            res.end(cuerpo);
        } catch {
            res.writeHead(404).end();
        }
    });
    await new Promise(r => servidor.listen(0, '127.0.0.1', r));
    return {
        url: `http://127.0.0.1:${servidor.address().port}/`,
        cerrar: () => {
            servidor.close();
            servidor.closeAllConnections();
        },
    };
}

function leerDisco(raiz, ruta) {
    const archivo = resolve(raiz, ruta);
    if (!archivo.startsWith(resolve(raiz) + sep)) throw new Error('fuera de la carpeta');
    return readFileSync(archivo);
}

/** Lee del repositorio en una revisión, sin tocar la copia de trabajo ni el índice. */
function lectorDeGit(revision) {
    const cache = new Map();
    return (ruta) => {
        if (!cache.has(ruta)) cache.set(ruta, git('show', `${revision}:${ruta}`).then(r => r.stdout));
        return cache.get(ruta);
    };
}

// =========================================
// CHROME
// =========================================

function buscarChrome() {
    const rutas = [
        process.env.CHROME_PATH,
        ...[process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean)
            .flatMap(d => [join(d, 'Google/Chrome/Application/chrome.exe'),
                join(d, 'Microsoft/Edge/Application/msedge.exe')]),
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium',
    ];
    const ruta = rutas.find(r => r && existsSync(r));
    if (!ruta) throw new Error('No encontré Chrome: indicá su ruta en CHROME_PATH');
    return ruta;
}

class Chrome {
    /** Un Chrome con perfil propio y vacío, en un puerto que elige él. */
    static async abrir() {
        const chrome = new Chrome();
        chrome.perfil = mkdtempSync(join(tmpdir(), 'nudario-probar-'));
        chrome.proceso = spawn(buscarChrome(), [
            '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${chrome.perfil}`,
            `--window-size=${VENTANA}`,
            '--no-first-run', '--no-default-browser-check', '--lang=es', 'about:blank',
        ], {stdio: 'ignore'});
        const archivo = join(chrome.perfil, 'DevToolsActivePort');
        for (let i = 0; i < 100 && !chrome.puerto; i++) {
            await dormir(100);
            if (existsSync(archivo)) chrome.puerto = Number(readFileSync(archivo, 'utf8').split('\n')[0]);
        }
        if (!chrome.puerto) throw new Error('Chrome no abrió el puerto de depuración');
        const {webSocketDebuggerUrl} = await (await fetch(`http://127.0.0.1:${chrome.puerto}/json/version`)).json();
        chrome.navegador = await Sesion.conectar(webSocketDebuggerUrl);
        return chrome;
    }

    /** Pestaña en un contexto nuevo: sin localStorage ni caché de la anterior. */
    async pestana() {
        const {browserContextId} = await this.navegador.pedir('Target.createBrowserContext');
        const {targetId} = await this.navegador.pedir('Target.createTarget', {url: 'about:blank', browserContextId});
        const sesion = await Sesion.conectar(`ws://127.0.0.1:${this.puerto}/devtools/page/${targetId}`);
        sesion.cerrar = async () => {
            sesion.ws.close();
            await this.navegador.pedir('Target.disposeBrowserContext', {browserContextId});
        };
        return sesion;
    }

    async cerrar() {
        const fin = new Promise(r => this.proceso.once('exit', r));
        this.navegador?.pedir('Browser.close').catch(() => {
        });
        await Promise.race([fin, dormir(3000)]);
        this.proceso.kill();
        // En Windows los procesos hijos sueltan el perfil un poco después
        try {
            rmSync(this.perfil, {recursive: true, force: true, maxRetries: 10, retryDelay: 200});
        } catch { /* queda en la carpeta temporal */
        }
    }
}

/** Conexión del protocolo de DevTools. */
class Sesion {
    static async conectar(url) {
        const s = new Sesion();
        s.ws = new WebSocket(url);
        s.id = 0;
        s.pendientes = new Map();
        s.alEvento = () => {
        };
        await new Promise((ok, mal) => {
            s.ws.addEventListener('open', ok, {once: true});
            s.ws.addEventListener('error', () => mal(new Error('No se pudo conectar con Chrome')), {once: true});
        });
        s.ws.addEventListener('message', ({data}) => {
            const m = JSON.parse(data);
            const p = s.pendientes.get(m.id);
            if (!p) return s.alEvento(m);
            s.pendientes.delete(m.id);
            if (m.error) p.mal(new Error(m.error.message)); else p.ok(m.result);
        });
        s.ws.addEventListener('close', () => s.pendientes.forEach(p => p.mal(new Error('Chrome cerró la conexión'))));
        return s;
    }

    pedir(method, params = {}) {
        return new Promise((ok, mal) => {
            this.pendientes.set(++this.id, {ok, mal});
            this.ws.send(JSON.stringify({id: this.id, method, params}));
        });
    }
}

/**
 * @returns {Promise<{salida: Object|null, dibujos: Object, errores: string[], captura: Buffer|null}>}
 */
async function correr(chrome, url, {modulo, ventana, pagina}) {
    const errores = [];
    const p = await chrome.pestana();
    p.alEvento = ({method, params}) => {
        if (method === 'Runtime.exceptionThrown') {
            const d = params.exceptionDetails;
            errores.push(`excepción: ${d.exception?.description ?? d.text}`);
        } else if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
            errores.push(`console.error: ${params.args.map(a => a.value ?? a.description).join(' ')}`);
        } else if (method === 'Log.entryAdded' && params.entry.level === 'error') {
            errores.push(`${params.entry.text} ${params.entry.url ?? ''}`.trim());
        }
    };
    let reloj;
    try {
        await Promise.all(['Runtime.enable', 'Log.enable', 'Page.enable'].map(m => p.pedir(m)));
        await p.pedir('Emulation.setFocusEmulationEnabled', {enabled: true});
        // Que la salida no dependa del tema de esta máquina
        await p.pedir('Emulation.setEmulatedMedia', {features: [{name: 'prefers-color-scheme', value: 'light'}]});
        if (ventana) {
            const [width, height] = ventana;
            await p.pedir('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile: true});
        }
        const cargada = new Promise(ok => {
            const anterior = p.alEvento;
            p.alEvento = (m) => m.method === 'Page.loadEventFired' ? ok() : anterior(m);
        });
        await p.pedir('Page.navigate', {url: `${url}${pagina}`});
        await cargada;
        const tope = new Promise((_, mal) => {
            reloj = setTimeout(() => mal(new Error(`sin respuesta en ${TOPE_PRUEBA_MS / 1000} s`)), TOPE_PRUEBA_MS);
        });
        const {result, exceptionDetails} = await Promise.race([tope, p.pedir('Runtime.evaluate', {
            expression: `import('/__probar/ayuda.js').then(m => m.correr('${modulo}'))`,
            awaitPromise: true, returnByValue: true,
        })]);
        if (exceptionDetails) {
            errores.push(`la prueba falló: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
        }
        const {data} = await p.pedir('Page.captureScreenshot', {format: 'png'});
        return {salida: null, dibujos: {}, ...result?.value, errores, captura: Buffer.from(data, 'base64')};
    } catch (error) {
        errores.push(`la prueba no terminó: ${error.message}`);
        return {salida: null, dibujos: {}, errores, captura: null};
    } finally {
        clearTimeout(reloj);
        await p.cerrar().catch(() => {
        });
    }
}

// =========================================
// COMPARACIÓN
// =========================================

/** Objeto a líneas `ruta: valor`, para comparar campo por campo. */
function aplanar(valor, ruta = '', out = new Map()) {
    if (valor && typeof valor === 'object') {
        for (const [k, v] of Object.entries(valor)) aplanar(v, ruta ? `${ruta}.${k}` : k, out);
    } else out.set(ruta, JSON.stringify(valor));
    return out;
}

/** Píxeles que cambian entre dos dibujos, por un nivel de color y por más; null si son de otro tamaño. */
function pixelesDistintos(a, b) {
    const [x, y] = [a, b].map(d => gunzipSync(Buffer.from(d, 'base64')));
    if (x.length !== y.length) return null;
    let unNivel = 0, mas = 0;
    for (let i = 0; i < x.length; i += 4) {
        let cambio = 0;
        for (let c = i; c < i + 4; c++) cambio = Math.max(cambio, Math.abs(x[c] - y[c]));
        if (cambio > 1) mas++;
        else if (cambio) unNivel++;
    }
    return {unNivel, mas, de: x.length / 4};
}

function diferencias(base, nueva) {
    const a = aplanar(base.salida), b = aplanar(nueva.salida);
    const out = [];
    for (const k of new Set([...a.keys(), ...b.keys()])) {
        const antes = a.get(k), ahora = b.get(k);
        if (antes === ahora) continue;
        const [da, db] = [base.dibujos[a.has(k) && JSON.parse(antes)], nueva.dibujos[b.has(k) && JSON.parse(ahora)]];
        const px = da && db && pixelesDistintos(da, db);
        if (px && px.mas <= TOLERANCIA && px.unNivel <= TOLERANCIA_UN_NIVEL) continue;
        out.push(px ? `${k}: cambian ${px.mas + px.unNivel} píxeles de ${px.de}, ${px.unNivel} por un nivel de color`
            : `${k}: ${antes ?? '(no estaba)'} → ${ahora ?? '(ya no está)'}`);
    }
    return out;
}

/** Sin puerto ni posición en el código, que cambian entre versiones aunque el error sea el mismo. */
const comparable = (error) => error.replace(/http:\/\/127\.0\.0\.1:\d+\//g, '').replace(/:\d+:\d+/g, '');

const recortar = (lineas, n = 25) => (
    lineas.length > n ? [...lineas.slice(0, n), `… y ${lineas.length - n} más`] : lineas);

// =========================================
// PROGRAMA
// =========================================

/** Tamaño de pantalla que pide una prueba, o null. Se lee del texto: el módulo es para la página. */
function ventanaDe(archivo) {
    const m = /^export const ventana = \[(\d+), (\d+)\]/m.exec(readFileSync(archivo, 'utf8'));
    return m && [Number(m[1]), Number(m[2])];
}

/** Página en la que corre una prueba. */
function paginaDe(archivo) {
    return /^export const pagina = '([^']+)'/m.exec(readFileSync(archivo, 'utf8'))?.[1] ?? 'index.html';
}

async function main() {
    const nombres = readdirSync(join(AQUI, 'pruebas')).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)).sort();
    if (op.lista) {
        for (const n of nombres) {
            const doc = /\/\*\* ?\n?\s*\*?\s*(.+)/.exec(readFileSync(join(AQUI, 'pruebas', `${n}.js`), 'utf8'))?.[1]
                ?? '';
            console.log(`${n.padEnd(16)} ${doc.replace(/\s*\*\/$/, '')}`);
        }
        return 0;
    }

    const sueltas = [];
    const elegidas = positionals.length ? positionals : nombres;
    const pruebas = elegidas.map(n => {
        if (nombres.includes(n)) {
            const archivo = join(AQUI, 'pruebas', `${n}.js`);
            return {
                nombre: n, modulo: `/__probar/pruebas/${n}.js`, ventana: ventanaDe(archivo),
                pagina: paginaDe(archivo)
            };
        }
        if (!existsSync(n)) throw new Error(`No existe la prueba "${n}". Hay: ${nombres.join(', ')}`);
        sueltas.push(resolve(n));
        return {
            nombre: basename(n, '.js'), modulo: `/__probar/suelta/${sueltas.length - 1}.js`, ventana: ventanaDe(n),
            pagina: paginaDe(n)
        };
    });

    const comparar = !op['sin-base'];
    const versiones = [{clave: 'nueva', leer: (ruta) => leerDisco(RAIZ, ruta)}];
    if (comparar) {
        const revision = String((await git('rev-parse', '--verify', `${op.contra}^{commit}`)).stdout).trim();
        versiones.unshift({clave: 'base', leer: lectorDeGit(revision)});
        console.log(`Copia de trabajo contra ${op.contra} (${revision.slice(0, 7)})`);
    }
    for (const v of versiones) v.servidor = await servir(v.leer, sueltas);

    const capturas = resolve(op.capturas ?? join(tmpdir(), 'nudario-capturas'));
    mkdirSync(capturas, {recursive: true});

    const cola = pruebas.flatMap(prueba => versiones.map(v => ({prueba, v})));
    const resultados = new Map();
    const chromes = [];
    try {
        await Promise.all(Array.from({length: Math.min(PARALELO, cola.length)}, async () => {
            const chrome = await Chrome.abrir();
            chromes.push(chrome);
            for (let t; (t = cola.shift());) {
                const r = await correr(chrome, t.v.servidor.url, t.prueba);
                if (r.captura) writeFileSync(join(capturas, `${t.prueba.nombre}-${t.v.clave}.png`), r.captura);
                resultados.set(`${t.prueba.nombre}/${t.v.clave}`, r);
            }
        }));
    } finally {
        await Promise.all(chromes.map(c => c.cerrar()));
        for (const v of versiones) v.servidor.cerrar();
    }

    let fallas = 0;
    for (const {nombre} of pruebas) {
        const nueva = resultados.get(`${nombre}/nueva`);
        const base = resultados.get(`${nombre}/base`);
        const conocidos = new Set(base?.errores.map(comparable));
        // Si la prueba no llegó al final se muestra todo, también lo que falla igual en la base
        const errores = [...new Set(nueva.errores)].filter(e => !nueva.salida || !conocidos.has(comparable(e)));
        const previos = new Set(nueva.errores).size - errores.length;
        const cambios = base?.salida && nueva.salida ? diferencias(base, nueva) : [];
        const mal = errores.length || cambios.length || !nueva.salida;
        if (mal) fallas++;
        const estado = errores.length || !nueva.salida ? 'ERROR' : cambios.length ? 'CAMBIÓ' : 'ok';
        console.log(`\n${estado.padEnd(7)}${nombre}` +
            (base && !base.salida ? '  (no corre en la base: sin comparar)' : '') +
            (previos ? `  (${previos} errores que ya estaban en la base)` : ''));
        for (const e of recortar(errores, 8)) console.log(`   ! ${e.split('\n').slice(0, 3).join('\n     ')}`);
        for (const c of recortar(cambios)) console.log(`   ~ ${c}`);
        if (!base && nueva.salida) console.log(JSON.stringify(nueva.salida, null, 2).replace(/^/gm, '   '));
    }
    console.log(`\n${pruebas.length - fallas} de ${pruebas.length} sin novedades. Capturas en ${capturas}`);
    return fallas ? 1 : 0;
}

try {
    process.exitCode = await main();
} catch (error) {
    console.error(error.stderr ? String(error.stderr).trim() : error.message);
    process.exitCode = 2;
}
