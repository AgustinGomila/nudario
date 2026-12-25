/**
 * preload.mjs — Escribe en las páginas del simulador y del catálogo la lista de los módulos que usa cada una:
 * `npm run preload`.
 *
 * Sin la lista, el navegador los descubre de a tandas, leyendo los `import` de cada uno, y cada tanda espera a la red.
 */
import {readFileSync, writeFileSync} from 'node:fs';
import {posix, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
/** Por página: su primer módulo, y lo que va delante de una dirección para llegar a la raíz. */
export const PAGES = Object.freeze({
    'index.html': {entry: 'src/main.js', root: ''}, 'en/index.html': {entry: 'src/main.js', root: '../'},
    'encyclopedia.html': {entry: 'src/encyclopedia.js', root: ''},
    'en/encyclopedia.html': {entry: 'src/encyclopedia.js', root: '../'},
});
const IMPORT = /^(?:import|export)\b[^;]*?'(\.[^']+)';/gm;
const LINKS = /(?: {4}<link href="[^"]*" rel="modulepreload">\r?\n)*(?= {4}<script src="[^"]*" type="module">)/;

/**
 * Los módulos que hacen falta para abrir una página, sin contar el primero, que ya lo pide ella.
 * @param {string} entry — el primero
 * @returns {string[]} direcciones desde la raíz, en orden alfabético
 */
function modules(entry) {
    const found = new Set([entry]);
    // Lo que se suma al recorrer un Set también se recorre
    for (const path of found) {
        for (const [, address] of readFileSync(resolve(ROOT, path), 'utf8').matchAll(IMPORT)) {
            found.add(posix.join(posix.dirname(path), address));
        }
    }
    found.delete(entry);
    return [...found].sort();
}

/**
 * La página con la lista al día.
 * @param {string} page — una de PAGES
 */
export function withPreload(page) {
    const html = readFileSync(resolve(ROOT, page), 'utf8'), end = html.includes('\r\n') ? '\r\n' : '\n';
    const {entry, root} = PAGES[page];
    const links = modules(entry).map((path) => `    <link href="${root}${path}" rel="modulepreload">${end}`);
    return html.replace(LINKS, () => links.join(''));
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
    for (const page of Object.keys(PAGES)) writeFileSync(resolve(ROOT, page), withPreload(page));
}
