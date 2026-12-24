/**
 * Hook PreToolUse (Bash|PowerShell): revisa el repo antes de un `git commit` de Claude.
 *
 *   - mensaje con prefijo del proyecto y sin Co-Authored-By
 *   - formato de IDEA, por si algo cambió sin pasar por los otros hooks
 *   - sintaxis de los .js cambiados, capas y JSDoc: el hook de edición no ve lo que se cambia con scripts
 *
 * Mira todo lo modificado o nuevo, no solo el índice, porque el `git add` suele venir en el
 * mismo comando. No corre todas las pruebas: tardan demasiado para un hook.
 *
 * Exit 2 + stderr: el commit no se hace y Claude recibe la lista. Un fallo del propio hook no
 * bloquea.
 */

import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {rulesProblem, ROOT, syntaxProblem} from './checks.mjs';
import {changedFiles, formatChanges} from './format.mjs';

const PREFIXES = ['Perf', 'Fix', 'Feat', 'Docs', 'Cleanup', 'Chore'];

/** `git`, al empezar un comando, con sus opciones (`-C ruta`, `--opcion=valor`) y `commit`. */
const GIT_OPTION = /-[cC][ \t]+(?:"[^"]*"|'[^']*'|\S+)|--?[\w-]+(?:=\S+)?/;
const GIT_COMMIT = new RegExp(`(?:^|[;&|\\n(])[ \\t]*git(?:[ \\t]+(?:${GIT_OPTION.source}))*[ \\t]+commit(?![\\w-])`);

/** Desde `git [opciones] commit` como comando, no la palabra dentro de un texto; null si no hay. */
function commitCommand(text) {
    // Un heredoc que no es del commit es el contenido de un archivo: puede nombrarlo sin ejecutarlo
    const command = text.replace(/^(.*)<<-?\s*(['"]?)(\w+)\2.*\n[\s\S]*?\n\s*\3\b/gm,
        (heredoc, before) => (/\bcommit\b/.test(before) ? heredoc : before));
    const m = GIT_COMMIT.exec(command);
    return m && command.slice(m.index);
}

/** Mensaje: heredoc, here-string, -m o -F archivo. null si no se puede saber. */
function commitMessage(commit) {
    const heredoc = /<<-?\s*(['"]?)(\w+)\1[^\n]*\n([\s\S]*?)\n\s*\2\b/.exec(commit)?.[3];
    const hereString = /@(['"])\r?\n([\s\S]*?)\r?\n\1@/.exec(commit)?.[2];
    if (heredoc ?? hereString) return heredoc ?? hereString;
    const inline = /\s(?:-[a-z]*m|--message)(?:\s+|=)(?:"((?:[^"\\]|\\.)*)"|'([^']*)')/.exec(commit);
    if (inline) return inline[1] ?? inline[2];
    const file = /\s(?:-F|--file)(?:\s+|=)["']?([^\s"']+)/.exec(commit)?.[1];
    return file && file !== '-' && existsSync(resolve(ROOT, file)) ? readFileSync(resolve(ROOT, file), 'utf8') : null;
}

/** Lo formatea; si algo cambió, hay que agregarlo de nuevo al índice. Sin IDEA el commit se hace igual. */
function formatProblem() {
    try {
        const files = formatChanges();
        return files.length ? `IDEA recién reformateó ${files.join(', ')}: hacer git add y repetir el commit` : null;
    } catch (error) {
        process.stderr.write(`No se pudo formatear con IDEA: ${error.message}\n`);
        return null;
    }
}

function review(commit) {
    const problems = changedFiles().filter((f) => /\.m?js$/.test(f)).map((f) => syntaxProblem(resolve(ROOT, f)));
    problems.push(rulesProblem());
    problems.push(formatProblem());
    const message = commitMessage(commit), subject = message?.trim().split('\n')[0].trim();
    if (/co-authored-by/i.test(message ?? commit)) {
        problems.push('El mensaje lleva Co-Authored-By: en este proyecto va sin esa línea');
    }
    if (subject && !new RegExp(`^(${PREFIXES.join('|')}): \\S`).test(subject)) {
        problems.push(`El asunto "${subject}" no empieza con un prefijo del proyecto (${PREFIXES.join(':, ')}:)`);
    }
    return problems.filter(Boolean);
}

let commit;
try {
    commit = commitCommand(JSON.parse(readFileSync(0, 'utf8')).tool_input?.command ?? '');
} catch {
    process.exit(0);
}
if (!commit) process.exit(0);

let problems;
try {
    problems = review(commit);
} catch (error) {
    process.stderr.write(`check-commit.mjs no pudo revisar: ${error.message}\n`);
    process.exit(1);   // avisa sin bloquear
}
if (problems.length) {
    process.stderr.write(`Commit frenado por la revisión del proyecto:\n- ${problems.join('\n- ')}\n`);
    process.exit(2);
}
