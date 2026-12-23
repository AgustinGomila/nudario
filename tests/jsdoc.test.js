/** Toda función con parámetros los tiene completos en su JSDoc: ver tools/jsdoc.mjs. */
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {test} from 'node:test';
import {functionsOf} from '../tools/jsdoc.mjs';

const ROOT = new URL('../', import.meta.url);

const problemsIn = (source) => functionsOf(source).flatMap(({problems}) => problems);

test('cada función de src y tools documenta todos sus parámetros', () => {
    const wrong = [];
    let count = 0;
    for (const folder of ['src/', 'tools/']) {
        for (const file of readdirSync(new URL(folder, ROOT), {recursive: true}).filter((f) => /\.m?js$/.test(f))) {
            const path = folder + file.replaceAll('\\', '/');
            for (const {name, line, problems} of functionsOf(readFileSync(new URL(path, ROOT), 'utf8'))) {
                count++;
                if (problems.length) wrong.push(`${path}:${line} ${name}: ${problems.join(', ')}`);
            }
        }
    }
    assert.ok(count > 200, `solo encontró ${count} funciones`);
    assert.ok(wrong.length === 0, wrong.join('; '));
});

test('reconoce lo que falta, lo que sobra y lo que cambió de nombre', () => {
    const cases = [
        ['function f(a) {}', ['no tiene JSDoc']],
        ['/** De otra cosa. */\n\nfunction f(a) {}', ['no tiene JSDoc']],
        ['/** @param {number} a */\nfunction f(a, b = [1, 2]) {}', ['falta @param de b']],
        ['/** @param {number} old */\nexport function f(a) {}', ['@param old debería ser a']],
        ['/** @param {number} a @param {number} b */\nconst f = (a) => a;', ['sobra @param b']],
        ['/** @param a */\nconst f = a => a;', ['@param a no tiene tipo']],
        ['/** @param {{x: number}} p */\nfunction f({x, y = 2}) {}', ['falta y en @param p']],
        ['class A {\n    /** Hace algo. */\n    set b(v) {\n    }\n}', ['falta @param de v']],
    ];
    for (const [source, expected] of cases) assert.deepEqual(problemsIn(source), expected, source);
});

test('acepta lo que está completo, y no confunde el resto con funciones', () => {
    const fine = [
        'function f() {}',
        '/** @param {{x: number, y?: number}} [p] @param {...string} rest */\nfunction* f({x, y = 2} = {}, ...rest) {}',
        '/**\n * @param {Object} p\n * @param {number} p.x\n * @param {number} q\n */\nasync function f({x}, q) {}',
        "/** @param {import('./k.js').K} k */\nfunction f({x, y}) {}",
        'class A {\n    b() {\n    }\n}\nfunction g() {\n    if (a) {\n    }\n    h(a);\n}',
        'const SHADER = `\nfunction f(a) {}\n`;\n// function f(a) {}\nconst r = /[`(]/;',
    ];
    for (const source of fine) assert.deepEqual(problemsIn(source), [], source);
});
