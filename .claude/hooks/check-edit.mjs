/**
 * Hook PostToolUse (Edit|Write|MultiEdit): sintaxis del archivo editado y, si es de src/, las capas.
 *
 * No hay compilación ni linter: sin esto, el error aparece recién al abrir la página. Exit 2 +
 * stderr: vuelve a Claude para que lo corrija.
 */

import {readFileSync} from 'node:fs';
import {relative, resolve} from 'node:path';
import {layersProblem, ROOT, syntaxProblem} from './checks.mjs';

let input;
try {
    input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
    process.exit(0);
}

const file = input.tool_input?.file_path;
if (!file || !/\.m?js$/i.test(file)) process.exit(0);
const path = relative(ROOT, resolve(ROOT, file)).replaceAll('\\', '/');
if (path.startsWith('..') || /^[a-z]:/i.test(path)) process.exit(0);   // fuera del repo

const problem = syntaxProblem(resolve(ROOT, file)) ?? (path.startsWith('src/') ? layersProblem() : null);
if (problem) {
    process.stderr.write(problem + '\n');
    process.exit(2);
}
