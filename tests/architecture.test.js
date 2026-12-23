/** Las capas solo dependen hacia abajo: core ← render ← ui ← app. */
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {dirname, join, relative, resolve, sep} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const SOURCE = fileURLToPath(new URL('../src', import.meta.url));
const ALLOWED = {
    core: ['core'],
    render: ['render', 'core'],
    ui: ['ui', 'render', 'core'],
    app: ['app', 'ui', 'render', 'core']
};

const files = readdirSync(SOURCE, {recursive: true}).filter((f) => f.endsWith('.js') && f.includes(sep));

test('cada módulo importa, también en sus tipos, solo de su capa o de las de abajo', () => {
    assert.ok(files.length > 10);
    for (const file of files) {
        const text = readFileSync(join(SOURCE, file), 'utf8');
        for (const [, target] of text.matchAll(/(?:^import [^;]*?from |\bimport\()'(.+?)'/gm)) {
            const layer = relative(SOURCE, resolve(SOURCE, dirname(file), target)).split(sep)[0];
            assert.ok(ALLOWED[file.split(sep)[0]].includes(layer), `${file} importa ${target}`);
        }
    }
});

test('el núcleo no usa el navegador', () => {
    for (const file of files.filter((f) => f.startsWith('core'))) {
        assert.doesNotMatch(readFileSync(join(SOURCE, file), 'utf8'), /\b(document|window|requestAnimationFrame)\b/,
            file);
    }
});
