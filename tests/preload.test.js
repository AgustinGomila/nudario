/** Las páginas del simulador piden de entrada todos los módulos que usan: ver tools/preload.mjs. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {PAGES, withPreload} from '../tools/preload.mjs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

for (const [page, root] of Object.entries(PAGES)) {
    test(`${page} pide de entrada los módulos que usa`, () => {
        const links = [...read(page).matchAll(/<link href="([^"]*)" rel="modulepreload">/g)].map(([, href]) => href);
        for (const path of ['src/app/app.js', 'src/ui/strings-es.js', 'src/core/geometry/vectors.js']) {
            assert.ok(links.includes(root + path), path);
        }
        assert.equal(new Set(links).size, links.length);
        assert.ok(read(page) === withPreload(page), 'la lista no está al día: correr `npm run preload`');
    });
}
