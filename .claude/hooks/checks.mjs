/** checks.mjs — Revisiones rápidas que comparten los hooks. Cada una devuelve el problema, o null. */

import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/** @param {string} file — ruta absoluta de un .js o .mjs */
export function syntaxProblem(file) {
    if (!existsSync(file)) return null;
    const {status, stderr} = spawnSync(process.execPath, ['--check', file], {encoding: 'utf8'});
    return status === 0 ? null : `Error de sintaxis en ${file}:\n${stderr.trim()}`;
}

/** Las capas, con la misma prueba que corre `npm test`. */
export function layersProblem() {
    // Dentro de una prueba, NODE_TEST_CONTEXT cambia la salida del corredor
    const {NODE_TEST_CONTEXT: _, ...env} = process.env;
    const {status, stdout} = spawnSync(process.execPath, ['--test', '--test-reporter=tap', 'tests/architecture.test.js'],
        {cwd: ROOT, encoding: 'utf8', env});
    if (status === 0) return null;
    const errors = [...stdout.matchAll(/^\s*error: (?:'(.*)'|\|-\n\s*(.*))$/gm)].map((m) => m[1] ?? m[2]);
    return `tests/architecture.test.js no pasa: ${errors.join('; ') || stdout.trim()}`;
}
