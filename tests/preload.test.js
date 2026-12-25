/** Las páginas del simulador y la del catálogo piden de entrada todos los módulos que usan: ver tools/preload.mjs. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {PAGES, withPreload} from '../tools/preload.mjs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

for (const [page, {root, entry}] of Object.entries(PAGES)) {
    test(`${page} pide de entrada los módulos que usa`, () => {
        const links = [...read(page).matchAll(/<link href="([^"]*)" rel="modulepreload">/g)].map(([, href]) => href);
        const own = entry === 'src/main.js' ? 'src/app/app.js' : 'src/ui/encyclopedia-page.js';
        for (const path of [own, 'src/ui/strings-es.js', 'src/core/geometry/vectors.js']) {
            assert.ok(links.includes(root + path), path);
        }
        assert.equal(new Set(links).size, links.length);
        assert.ok(read(page) === withPreload(page), 'la lista no está al día: correr `npm run preload`');
    });
}
