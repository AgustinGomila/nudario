/** checks.mjs — Revisiones rápidas que comparten los hooks. Cada una devuelve el problema, o null. */

import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const RULES = ['tests/architecture.test.js', 'tests/jsdoc.test.js'];

/** @param {string} file — ruta absoluta de un .js o .mjs */
export function syntaxProblem(file) {
    if (!existsSync(file)) return null;
    const {status, stderr} = spawnSync(process.execPath, ['--check', file], {encoding: 'utf8'});
    return status === 0 ? null : `Error de sintaxis en ${file}:\n${stderr.trim()}`;
}

/** Las capas y el JSDoc, con las mismas pruebas que corre `npm test`. */
export function rulesProblem() {
    // Dentro de una prueba, NODE_TEST_CONTEXT cambia la salida del corredor
    const {NODE_TEST_CONTEXT: _, ...env} = process.env;
    const {status, stdout} = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...RULES],
        {cwd: ROOT, encoding: 'utf8', env});
    if (status === 0) return null;
    const errors = [...stdout.matchAll(/^\s*error: (?:'(.*)'|\|-\n\s*(.*))$/gm)].map((m) => m[1] ?? m[2]);
    return `${RULES.join(' y ')}: ${errors.join('; ') || stdout.trim()}`;
}
