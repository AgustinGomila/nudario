/**
 * Hook PostToolUse (Edit|Write|MultiEdit): sintaxis del archivo editado y, si es de src/ o tools/, las capas y
 * que el JSDoc de cada función tenga todos sus parámetros. Si está bien, lo formatea con IDEA (format.mjs).
 *
 * No hay compilación ni linter: sin esto, el error aparece recién al abrir la página. Exit 2 +
 * stderr: vuelve a Claude para que lo corrija.
 */

import {readFileSync} from 'node:fs';
import {relative, resolve} from 'node:path';
import {rulesProblem, ROOT, syntaxProblem} from './checks.mjs';
import {formatAndTell} from './format.mjs';

let input;
try {
    input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
    process.exit(0);
}

const file = input.tool_input?.file_path;
if (!file) process.exit(0);
const path = relative(ROOT, resolve(ROOT, file)).replaceAll('\\', '/');
if (path.startsWith('..') || /^[a-z]:/i.test(path)) process.exit(0);   // fuera del repo

/** Lo que está mal en un .js; null si nada. */
function scriptProblem() {
    return syntaxProblem(resolve(ROOT, file)) ?? (/^(src|tools)\//.test(path) ? rulesProblem() : null);
}

const problem = /\.m?js$/i.test(file) ? scriptProblem() : null;
if (problem) {
    process.stderr.write(problem + '\n');
    process.exit(2);
}
formatAndTell();
