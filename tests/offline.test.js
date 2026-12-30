/** La app instalada: el manifiesto, los íconos y la copia para abrirla sin conexión. */
import assert from 'node:assert/strict';
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const ROOT = new URL('../', import.meta.url);
const SITE = 'https://example.org/nudario/';
const MANIFESTS = ['manifest.webmanifest', 'en/manifest.webmanifest'];
/** La muestra el servidor cuando no encuentra otra: sin conexión no hace falta. */
const MISSING_PAGE = '404.html';
const read = (path) => readFileSync(new URL(path, ROOT), 'utf8');
const filesIn = (folder, pattern) => readdirSync(new URL(folder, ROOT), {recursive: true})
    .map((file) => folder + file.replaceAll('\\', '/')).filter((path) => pattern.test(path));

/** sw.js con una red y un almacenamiento de mentira. `network(url)` devuelve una respuesta o falla. */
function startWorker(network) {
    const listeners = {}, stored = new Map();
    const absolute = (path) => new URL(path, SITE).href;
    const cache = {
        put: async (path, response) => void stored.set(absolute(path), response),
        match: async (path) => stored.get(absolute(path)),
    };
    runInNewContext(read('sw.js'), {
        URL, Response, caches: {open: async () => cache},
        fetch: async (request) => network(absolute(request.url ?? request)),
        self: {
            location: new URL(SITE), skipWaiting() {
            }, addEventListener: (type, listener) => {
                listeners[type] = listener;
            },
        },
    });
    /** Manda un evento y espera todo lo que deja pendiente. */
    const send = async (type, request) => {
        const pending = [];
        let answer;
        listeners[type]({
            request, waitUntil: (promise) => pending.push(promise), respondWith: (promise) => {
                answer = promise;
            },
        });
        const response = await answer;
        await Promise.all(pending);
        return response;
    };
    const open = (path, destination = 'document') => send('fetch',
        {url: absolute(path), method: 'GET', destination});
    return {stored, install: () => send('install'), open};
}

test('se guarda todo lo que la app usa, y nada que no exista', async () => {
    const worker = startWorker((url) => new Response(url));
    await worker.install();
    const expected = ['icon.svg', ...filesIn('src/', /\.js$/), ...filesIn('styles/', /\.css$/),
        ...filesIn('en/', /\.html$/),
        ...readdirSync(ROOT).filter((file) => file.endsWith('.html') && file !== MISSING_PAGE)];
    assert.deepEqual([...worker.stored.keys()].map((url) => url.slice(SITE.length)).sort(), expected.sort(),
        'actualizar FILES en sw.js');
});

test('con conexión manda la red, y sin ella, la última copia completa', async () => {
    let version = 'una', broken = null;
    const worker = startWorker((url) => {
        if (version === null) throw new TypeError('sin red');
        return new Response(`${version} ${url.slice(SITE.length)}`, {status: url.endsWith(broken) ? 404 : 200});
    });
    const text = async (...args) => (await worker.open(...args)).text();
    await worker.install();

    version = 'dos';
    assert.equal(await text('src/main.js', 'script'), 'dos src/main.js');
    version = null;
    assert.equal(await text('src/main.js', 'script'), 'una src/main.js', 'un archivo suelto no renueva la copia');

    version = 'tres';
    broken = 'src/main.js';
    await text('index.html');
    version = null;
    assert.equal(await text('index.html'), 'una index.html', 'si falta algo, no se guarda nada');

    version = 'cuatro';
    broken = null;
    await text('');
    version = null;
    assert.equal(await text(''), 'cuatro index.html');
    assert.equal(await text('en/'), 'cuatro en/index.html');
    assert.equal((await worker.open('no-existe.js', 'script')).type, 'error');
});

test('los dos idiomas instalan la misma app, con íconos del tamaño que dicen', () => {
    const [spanish, english] = MANIFESTS.map((path) => {
        const manifest = JSON.parse(read(path)), base = new URL(path, SITE);
        for (const {src, sizes} of manifest.icons) {
            const png = readFileSync(new URL(new URL(src, base).href.slice(SITE.length), ROOT));
            assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes, src);
        }
        return {...manifest, start: new URL(manifest.start_url, base).href, scope: new URL(manifest.scope, base).href};
    });
    // Sin `id`, la identidad es la dirección de inicio. La página en español pasa sola al otro idioma
    assert.equal(spanish.id ?? english.id, undefined);
    assert.equal(spanish.start, `${SITE}index.html`);
    assert.equal(english.start, spanish.start);
    assert.deepEqual([spanish.scope, english.scope], [SITE, SITE]);
    assert.deepEqual([spanish.lang, english.lang], ['es', 'en']);
});

test('cada página lleva a su manifiesto, y los colores son los de los estilos', () => {
    const css = read('styles/main.css');
    const colors = (name) => new RegExp(`${name}: light-dark\\((#\\w+), (#\\w+)\\)`).exec(css).slice(1);
    const [light, dark] = colors('--panel');
    for (const folder of ['', 'en/']) {
        for (const page of ['index.html', 'theory.html', 'encyclopedia.html', 'practical-knots.html',
            'decorative-knots.html', 'game.html']) {
            assert.ok(read(folder + page).includes('<link href="manifest.webmanifest" rel="manifest">'), folder + page);
        }
        const html = read(`${folder}index.html`), manifest = JSON.parse(read(`${folder}manifest.webmanifest`));
        assert.ok(html.includes(`<meta content="${light}" media="(prefers-color-scheme: light)" name="theme-color">`));
        assert.ok(html.includes(`<meta content="${dark}" media="(prefers-color-scheme: dark)" name="theme-color">`));
        assert.deepEqual([manifest.theme_color, manifest.background_color], [light, colors('--stage')[0]]);
    }
    assert.ok(existsSync(new URL('icons/apple-180.png', ROOT)));
});
