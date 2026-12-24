/**
 * inspect.mjs — Inspección de código de IntelliJ IDEA, sin dependencias (Node 22+).
 *
 *   node .claude/skills/inspect-code/inspect.mjs [opciones]
 *
 * Trabaja sobre una copia del repo y con una configuración propia, en la carpeta temporal: se puede usar con la IDE
 * abierta, y no toca ni su configuración ni el .idea del proyecto.
 *
 * --against REV  muestra solo los avisos que no estaban en esa revisión
 * --all          muestra también los que están en NOISE
 *
 * Sale con 1 si hay avisos y con 2 si la inspección no terminó. La IDE se busca en las rutas habituales de Windows o en
 * IDEA_PATH.
 */
import {execFileSync, spawn} from 'node:child_process';
import {cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {freemem, tmpdir} from 'node:os';
import {basename, dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {findIdea} from '../../hooks/idea.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const ROOT = resolve(HERE, '../../..');
const PROFILE = join(HERE, 'profile.xml');
/** Se vacía en cada corrida: con la caché de la anterior, la IDE lee archivos viejos, y no tarda menos. */
const WORK = join(tmpdir(), 'nudario-inspection');
const TIMEOUT_MS = 5 * 60_000;
/** Memoria libre para correr dos a la vez; con menos, van una después de la otra. */
const MEMORY_FOR_TWO = 10 * 2 ** 30;
/** Del .idea del proyecto, lo que dice cómo leer el código; workspace.xml es de la IDE abierta. */
const SETTINGS = ['misc.xml', 'modules.xml', 'vcs.xml', 'nudario.iml', 'jsLibraryMappings.xml'];

/** Avisos que no dicen nada del código, con su porqué. Los que sobran enteros se apagan en profile.xml. */
const NOISE = [
    {
        why: 'no reconoce los tipos numéricos y de tuplas', type: 'JSCheckFunctionSignatures',
        text: /ArrayLike<number>|type unknown|\[any, any|FlatArray|Float32List|type Node\[]/
    },
    {
        why: 'findElement devuelve HTMLElement, y es de un tipo más preciso', type: 'JSCheckFunctionSignatures',
        text: /type (HTMLElement|SVGElement|Event) is not/
    },
    {
        why: 'findElement devuelve HTMLElement, y es de un tipo más preciso', type: 'JSUnresolvedReference',
        text: / (close|showModal|getScreenCTM|inverse|createTHead|createTBody|valueAsNumber|value|checked|open)\b/
    },
    {
        why: 'pierde los tipos al copiar un objeto con {...}',
        type: /^JS(CheckFunctionSignatures|ValidateTypes)$/, text: /\(any & \{/
    },
    {
        why: 'toma lo que devuelve un generador por lo que entrega', type: 'JSValidateTypes',
        text: /result type void$/
    },
    {
        why: 'no conoce los parámetros de toString y toLocaleString', type: 'JSCheckFunctionSignatures',
        element: /^\((RADIX|'es'|'en')\)$/
    },
    {why: 'los reemplazos de las pruebas no son completos', type: 'JSCheckFunctionSignatures', file: /^tests\//},
    {why: 'no conoce Node', type: /^JS(UnresolvedReference|ValidateJSDoc)$/, file: /^(\.claude|tools|tests)\//},
    {why: 'se cargan por su nombre', type: 'JSUnusedGlobalSymbols', file: /^(\.claude|tests)\//},
];

const {values: op} = parseArgs({options: {against: {type: 'string'}, all: {type: 'boolean'}}});
const git = (args, options) => execFileSync('git', ['-C', ROOT, ...args], {encoding: 'utf8', ...options});

/** Copia el repo como está en el disco, con lo que todavía no se commiteó, o en una revisión. */
function copyTo(target, revision) {
    mkdirSync(target, {recursive: true});
    if (revision) {
        // Con un índice aparte: no toca el del repo
        const env = {...process.env, GIT_INDEX_FILE: `${target}.index`};
        git(['read-tree', revision], {env});
        git(['checkout-index', '-a', `--prefix=${target.replaceAll('\\', '/')}/`], {env});
    } else {
        const files = git(['ls-files', '-z', '--cached', '--others', '--exclude-standard']).split('\0');
        for (const file of new Set(files)) {
            if (file && existsSync(join(ROOT, file))) cpSync(join(ROOT, file), join(target, file));
        }
    }
    for (const setting of SETTINGS) {
        const source = join(ROOT, '.idea', setting);
        if (existsSync(source)) cpSync(source, join(target, '.idea', setting));
    }
}

/** Corre la IDE sobre una copia y devuelve sus avisos. */
async function inspect(idea, name, revision) {
    const folder = join(WORK, name), project = join(folder, 'nudario'), output = join(folder, 'result');
    rmSync(folder, {recursive: true, force: true, maxRetries: 10, retryDelay: 200});
    copyTo(project, revision);
    const properties = join(folder, 'idea.properties');
    writeFileSync(properties, ['config', 'system', 'log']
        .map((part) => `idea.${part}.path=${join(folder, part).replaceAll('\\', '/')}`).join('\n'));

    let text = '', expired = false;
    const child = spawn(idea, ['inspect', project, PROFILE, output, '-v1', '-format', 'json'],
        {env: {...process.env, IDEA_PROPERTIES: properties}, stdio: ['ignore', 'pipe', 'pipe']});
    for (const channel of [child.stdout, child.stderr]) channel.on('data', (part) => {
        text += part;
    });
    const clock = setTimeout(() => {
        expired = true;
        child.kill();
    }, TIMEOUT_MS);
    const code = await new Promise((ok, bad) => child.on('error', bad).on('close', ok));
    clearTimeout(clock);
    const log = join(folder, 'output.txt');
    writeFileSync(log, text);
    // Sin .descriptions.json no llegó al final: sin avisos no sería lo mismo que todo bien
    if (expired || code !== 0 || !existsSync(join(output, '.descriptions.json'))) {
        const reason = expired ? 'tardó demasiado' : text.trim().split('\n').at(-1).trim();
        throw new Error(`La inspección de ${name} no terminó: ${reason}\nTodo lo que dijo: ${log}`);
    }
    const read = (f) => JSON.parse(readFileSync(join(output, f), 'utf8')).problems;
    return readdirSync(output).filter((f) => f.endsWith('.json') && !f.startsWith('.') && !f.includes('_aggregate'))
        .flatMap((f) => read(f).map((p) => notice(basename(f, '.json'), p)));
}

/** Lo que interesa de un aviso, sin HTML. */
function notice(type, {file, line, highlighted_element: element = '', description, problem_class: kind}) {
    const text = description.replace(/<[^>]+>/g, '').replace(/&#32;|&nbsp;/g, ' ').replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>').replaceAll('&amp;', '&').replace(/\s+/g, ' ').trim();
    return {
        type, file: file.replace(/^.*\$PROJECT_DIR\$\//, ''), line, severity: kind?.severity ?? '',
        element: element.replace(/\s+/g, ' '), text
    };
}

/** Lo que puede mirar una regla de NOISE. */
const FIELDS = ['type', 'file', 'element', 'text'];
const matches = (rule, value) => !rule || (typeof rule === 'string' ? rule === value : rule.test(value));
const noiseOf = (a) => NOISE.find((r) => FIELDS.every((field) => matches(r[field], a[field])));

/** Los que no estaban en la base. Sin el número de línea, que cambia al editar más arriba. */
function newOnes(notices, base) {
    const key = (a) => [a.type, a.file, a.element, a.text].join('\n'), remaining = new Map();
    for (const a of base) remaining.set(key(a), (remaining.get(key(a)) ?? 0) + 1);
    return notices.filter((a) => {
        const n = remaining.get(key(a)) ?? 0;
        remaining.set(key(a), n - 1);
        return n <= 0;
    });
}

const truncate = (text, n) => (text.length > n ? `${text.slice(0, n)}…` : text);

async function main() {
    const idea = findIdea();
    const revision = op.against && git(['rev-parse', '--verify', `${op.against}^{commit}`]).trim();
    const against = revision ? `, contra ${op.against} (${revision.slice(0, 7)})` : '';
    console.log(`${basename(dirname(dirname(idea)))}${against}`);
    let notices, base = [];
    if (revision && freemem() > MEMORY_FOR_TWO) {
        [notices, base] = await Promise.all([inspect(idea, 'copy'), inspect(idea, 'base', revision)]);
    } else {
        notices = await inspect(idea, 'copy');
        if (revision) base = await inspect(idea, 'base', revision);
    }
    if (revision) notices = newOnes(notices, base);

    const visible = notices.filter((a) => op.all || !noiseOf(a)), hidden = new Map();
    if (!op.all) {
        for (const r of notices.map(noiseOf).filter(Boolean)) hidden.set(r.why, (hidden.get(r.why) ?? 0) + 1);
    }
    for (const [type, group] of Object.entries(Object.groupBy(visible, (a) => a.type))) {
        console.log(`\n${type} (${group.length}, ${group[0].severity})`);
        for (const a of group) {
            console.log(`   ${a.file}:${a.line}  [${truncate(a.element, 50)}] ${truncate(a.text, 220)}`);
        }
    }
    console.log(`\n${visible.length} avisos${revision ? ' nuevos' : ''}`);
    for (const [why, n] of hidden) console.log(`   ${n} ocultos: ${why}`);
    return visible.length ? 1 : 0;
}

try {
    process.exitCode = await main();
} catch (error) {
    console.error(error.stderr ? String(error.stderr).trim() : error.message);
    process.exitCode = 2;
}
