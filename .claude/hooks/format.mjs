/**
 * format.mjs — Formatea con IntelliJ IDEA lo que cambió, para que reformatear en la IDE no agregue diferencias.
 *
 * Usa el estilo de .editorconfig y, en lo demás, el de fábrica. Tiene su propia configuración en la carpeta temporal:
 * si no, no andaría con la IDE abierta. Arrancarla lleva unos segundos, así que recuerda cómo quedó cada archivo y no
 * vuelve a formatear lo que sigue igual.
 */

import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, rmdirSync, statSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {ROOT, syntaxProblem} from './checks.mjs';
import {findIdea} from './idea.mjs';

const WORK = join(tmpdir(), 'nudario-formato'), SEEN = join(WORK, 'vistos.json'), LOCK = join(WORK, 'en-uso');
const FORMATTED = /\.(m?js|css|html|md|json)$/;
const TIMEOUT_MS = 60_000, RETRY_MS = 200;

const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const hashOf = (file) => createHash('sha1').update(readFileSync(resolve(ROOT, file))).digest('hex');

/** Lo modificado o nuevo respecto del último commit, relativo a ROOT. */
export function changedFiles() {
    const list = (...args) => (spawnSync('git', ['-C', ROOT, ...args], {encoding: 'utf8'}).stdout ?? '').split('\0');
    return [...new Set([...list('diff', '-z', '--name-only', '--diff-filter=d', 'HEAD'),
        ...list('ls-files', '-z', '--others', '--exclude-standard')])].filter(Boolean);
}

/** Cómo quedó cada archivo la última vez, por su nombre. @returns {Object<string, string>} */
function seenHashes() {
    try {
        return JSON.parse(readFileSync(SEEN, 'utf8'));
    } catch {
        return {};
    }
}

function pendingFiles() {
    const seen = seenHashes();
    return changedFiles().filter((file) => FORMATTED.test(file) && existsSync(resolve(ROOT, file))
        && seen[file] !== hashOf(file) && !(/\.m?js$/.test(file) && syntaxProblem(resolve(ROOT, file))));
}

/** De a uno por vez: dos ediciones seguidas pueden correr sus hooks juntas, y la configuración es una sola. */
function takeLock() {
    const limit = Date.now() + TIMEOUT_MS;
    while (true) {
        try {
            mkdirSync(LOCK);
            return;
        } catch (error) {
            if (error.code !== 'EEXIST') throw error;
        }
        // Quedó de una corrida que se cortó
        const age = Date.now() - (statSync(LOCK, {throwIfNoEntry: false})?.mtimeMs ?? Date.now());
        if (age > 2 * TIMEOUT_MS) rmdirSync(LOCK);
        else if (Date.now() > limit) throw new Error('otra corrida del formateador no termina');
        else pause(RETRY_MS);
    }
}

/**
 * Formatea lo pendiente.
 * @returns {string[]} los archivos que cambiaron
 */
export function formatChanges() {
    if (pendingFiles().length === 0) return [];
    mkdirSync(WORK, {recursive: true});
    takeLock();
    try {
        const files = pendingFiles();   // mientras esperaba, otra corrida pudo hacerlos
        if (files.length === 0) return [];
        const before = files.map(hashOf), properties = join(WORK, 'idea.properties');
        writeFileSync(properties, ['config', 'system', 'log']
            .map((part) => `idea.${part}.path=${join(WORK, part).replaceAll('\\', '/')}`).join('\n'));
        const {status, error, stdout, stderr} = spawnSync(findIdea(),
            ['format', '-allowDefaults', ...files.map((file) => resolve(ROOT, file))],
            {encoding: 'utf8', timeout: TIMEOUT_MS, env: {...process.env, IDEA_PROPERTIES: properties}});
        if (status !== 0) throw error ?? new Error(`${stdout}\n${stderr}`.trim());
        const after = files.map(hashOf), changed = changedFiles(), seen = seenHashes();
        files.forEach((file, i) => {
            seen[file] = after[i];
        });
        // Lo ya commiteado no hace falta recordarlo
        writeFileSync(SEEN, JSON.stringify(Object.fromEntries(
            Object.entries(seen).filter(([file]) => changed.includes(file)))));
        return files.filter((_, i) => after[i] !== before[i]);
    } finally {
        rmdirSync(LOCK);
    }
}

/** Para los hooks PostToolUse: formatea, y le avisa a Claude qué archivos ya no son como los escribió. */
export function formatAndTell() {
    try {
        const files = formatChanges();
        if (files.length === 0) return;
        process.stdout.write(JSON.stringify({
            hookSpecificOutput: {
                hookEventName: 'PostToolUse',
                additionalContext: `IDEA reformateó ${files.join(', ')}: leerlos de nuevo antes de editarlos.`,
            },
        }));
    } catch (error) {
        process.stderr.write(`No se pudo formatear con IDEA: ${error.message}\n`);
        process.exitCode = 1;   // avisa sin bloquear
    }
}
