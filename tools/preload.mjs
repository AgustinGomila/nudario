/**
 * preload.mjs — Escribe en las dos páginas del simulador la lista de los módulos que usa: `npm run preload`.
 *
 * Sin la lista, el navegador los descubre de a tandas, leyendo los `import` de cada uno, y cada tanda espera a la red.
 */
import {readFileSync, writeFileSync} from 'node:fs';
import {posix, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const ENTRY = 'src/main.js';
/** Las páginas del simulador, con lo que va delante de una dirección para llegar a la raíz. */
export const PAGES = Object.freeze({'index.html': '', 'en/index.html': '../'});
const IMPORT = /^(?:import|export)\b[^;]*?'(\.[^']+)';/gm;
const LINKS = /(?: {4}<link href="[^"]*" rel="modulepreload">\r?\n)*(?= {4}<script src="[^"]*" type="module">)/;

/**
 * Los módulos que hacen falta para abrir el simulador, sin contar el primero, que ya lo pide la página.
 * @returns {string[]} direcciones desde la raíz, en orden alfabético
 */
function modules() {
    const found = new Set([ENTRY]);
    // Lo que se suma al recorrer un Set también se recorre
    for (const path of found) {
        for (const [, address] of readFileSync(resolve(ROOT, path), 'utf8').matchAll(IMPORT)) {
            found.add(posix.join(posix.dirname(path), address));
        }
    }
    found.delete(ENTRY);
    return [...found].sort();
}

/**
 * La página con la lista al día.
 * @param {string} page — una de PAGES
 */
export function withPreload(page) {
    const html = readFileSync(resolve(ROOT, page), 'utf8'), end = html.includes('\r\n') ? '\r\n' : '\n';
    const links = modules().map((path) => `    <link href="${PAGES[page]}${path}" rel="modulepreload">${end}`);
    return html.replace(LINKS, () => links.join(''));
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
    for (const page of Object.keys(PAGES)) writeFileSync(resolve(ROOT, page), withPreload(page));
}
