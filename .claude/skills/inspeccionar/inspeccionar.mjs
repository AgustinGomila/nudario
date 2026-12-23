/**
 * inspeccionar.mjs — Inspección de código de IntelliJ IDEA, sin dependencias (Node 22+).
 *
 *   node .claude/skills/inspeccionar/inspeccionar.mjs [opciones]
 *
 * Trabaja sobre una copia del repo y con una configuración propia, en la carpeta temporal: se puede usar con la IDE
 * abierta, y no toca ni su configuración ni el .idea del proyecto.
 *
 * --contra REV  muestra solo los avisos que no estaban en esa revisión
 * --todo        muestra también los que están en RUIDO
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

const AQUI = fileURLToPath(new URL('.', import.meta.url));
const RAIZ = resolve(AQUI, '../../..');
const PERFIL = join(AQUI, 'perfil.xml');
/** Se vacía en cada corrida: con la caché de la anterior, la IDE lee archivos viejos, y no tarda menos. */
const TRABAJO = join(tmpdir(), 'nudario-inspeccion');
const TOPE_MS = 5 * 60_000;
/** Memoria libre para correr dos a la vez; con menos, van una después de la otra. */
const MEMORIA_PARA_DOS = 10 * 2 ** 30;
/** Del .idea del proyecto, lo que dice cómo leer el código; workspace.xml es de la IDE abierta. */
const AJUSTES = ['misc.xml', 'modules.xml', 'vcs.xml', 'nudario.iml', 'jsLibraryMappings.xml'];

/** Avisos que no dicen nada del código, con su porqué. Los que sobran enteros se apagan en perfil.xml. */
const RUIDO = [
    {
        porque: 'no reconoce los tipos numéricos y de tuplas', tipo: 'JSCheckFunctionSignatures',
        texto: /ArrayLike<number>|type unknown|\[any, any|FlatArray|Float32List|type Node\[]/
    },
    {
        porque: 'findElement devuelve HTMLElement, y es de un tipo más preciso', tipo: 'JSCheckFunctionSignatures',
        texto: /type (HTMLElement|SVGElement|Event) is not/
    },
    {
        porque: 'findElement devuelve HTMLElement, y es de un tipo más preciso', tipo: 'JSUnresolvedReference',
        texto: / (close|showModal|getScreenCTM|inverse|createTHead|createTBody|valueAsNumber|value|checked|open)\b/
    },
    {
        porque: 'pierde los tipos al copiar un objeto con {...}',
        tipo: /^JS(CheckFunctionSignatures|ValidateTypes)$/, texto: /\(any & \{/
    },
    {
        porque: 'toma lo que devuelve un generador por lo que entrega', tipo: 'JSValidateTypes',
        texto: /result type void$/
    },
    {
        porque: 'no conoce los parámetros de toString y toLocaleString', tipo: 'JSCheckFunctionSignatures',
        elemento: /^\((RADIX|'es'|'en')\)$/
    },
    {porque: 'los reemplazos de las pruebas no son completos', tipo: 'JSCheckFunctionSignatures', archivo: /^tests\//},
    {porque: 'no conoce Node', tipo: /^JS(UnresolvedReference|ValidateJSDoc)$/, archivo: /^(\.claude|tools|tests)\//},
    {porque: 'se cargan por su nombre', tipo: 'JSUnusedGlobalSymbols', archivo: /^(\.claude|tests)\//},
];

const {values: op} = parseArgs({options: {contra: {type: 'string'}, todo: {type: 'boolean'}}});
const git = (args, opciones) => execFileSync('git', ['-C', RAIZ, ...args], {encoding: 'utf8', ...opciones});

/** El ejecutable de la IDE más nueva. */
function buscarIdea() {
    if (process.env.IDEA_PATH) return process.env.IDEA_PATH;
    const {LOCALAPPDATA, PROGRAMFILES} = process.env;
    const carpetas = [LOCALAPPDATA && join(LOCALAPPDATA, 'Programs'), PROGRAMFILES && join(PROGRAMFILES, 'JetBrains')];
    const encontradas = carpetas
        .filter((carpeta) => carpeta && existsSync(carpeta))
        .flatMap((carpeta) => readdirSync(carpeta).filter((n) => n.startsWith('IntelliJ')).map((n) => join(carpeta, n)))
        .filter((ide) => existsSync(join(ide, 'bin/idea64.exe')) && existsSync(join(ide, 'product-info.json')))
        .map((ide) => ({ide, version: JSON.parse(readFileSync(join(ide, 'product-info.json'), 'utf8')).version}))
        .sort((a, b) => b.version.localeCompare(a.version, 'en', {numeric: true}));
    if (!encontradas.length) throw new Error('No encontré IntelliJ IDEA: indicá su ejecutable en IDEA_PATH');
    return join(encontradas[0].ide, 'bin/idea64.exe');
}

/** Copia el repo como está en el disco, con lo que todavía no se commiteó, o en una revisión. */
function copiar(destino, revision) {
    mkdirSync(destino, {recursive: true});
    if (revision) {
        // Con un índice aparte: no toca el del repo
        const env = {...process.env, GIT_INDEX_FILE: `${destino}.index`};
        git(['read-tree', revision], {env});
        git(['checkout-index', '-a', `--prefix=${destino.replaceAll('\\', '/')}/`], {env});
    } else {
        const archivos = git(['ls-files', '-z', '--cached', '--others', '--exclude-standard']).split('\0');
        for (const archivo of new Set(archivos)) {
            if (archivo && existsSync(join(RAIZ, archivo))) cpSync(join(RAIZ, archivo), join(destino, archivo));
        }
    }
    for (const ajuste of AJUSTES) {
        const origen = join(RAIZ, '.idea', ajuste);
        if (existsSync(origen)) cpSync(origen, join(destino, '.idea', ajuste));
    }
}

/** Corre la IDE sobre una copia y devuelve sus avisos. */
async function inspeccionar(idea, nombre, revision) {
    const carpeta = join(TRABAJO, nombre), proyecto = join(carpeta, 'nudario'), salida = join(carpeta, 'resultado');
    rmSync(carpeta, {recursive: true, force: true, maxRetries: 10, retryDelay: 200});
    copiar(proyecto, revision);
    const propiedades = join(carpeta, 'idea.properties');
    writeFileSync(propiedades, ['config', 'system', 'log']
        .map((parte) => `idea.${parte}.path=${join(carpeta, parte).replaceAll('\\', '/')}`).join('\n'));

    let texto = '', vencido = false;
    const proceso = spawn(idea, ['inspect', proyecto, PERFIL, salida, '-v1', '-format', 'json'],
        {env: {...process.env, IDEA_PROPERTIES: propiedades}, stdio: ['ignore', 'pipe', 'pipe']});
    for (const canal of [proceso.stdout, proceso.stderr]) canal.on('data', (parte) => {
        texto += parte;
    });
    const reloj = setTimeout(() => {
        vencido = true;
        proceso.kill();
    }, TOPE_MS);
    const codigo = await new Promise((ok, mal) => proceso.on('error', mal).on('close', ok));
    clearTimeout(reloj);
    const registro = join(carpeta, 'salida.txt');
    writeFileSync(registro, texto);
    // Sin .descriptions.json no llegó al final: sin avisos no sería lo mismo que todo bien
    if (vencido || codigo !== 0 || !existsSync(join(salida, '.descriptions.json'))) {
        const motivo = vencido ? 'tardó demasiado' : texto.trim().split('\n').at(-1).trim();
        throw new Error(`La inspección de ${nombre} no terminó: ${motivo}\nTodo lo que dijo: ${registro}`);
    }
    const leer = (f) => JSON.parse(readFileSync(join(salida, f), 'utf8')).problems;
    return readdirSync(salida).filter((f) => f.endsWith('.json') && !f.startsWith('.') && !f.includes('_aggregate'))
        .flatMap((f) => leer(f).map((p) => aviso(basename(f, '.json'), p)));
}

/** Lo que interesa de un aviso, sin HTML. */
function aviso(tipo, {file, line, highlighted_element: elemento = '', description, problem_class: clase}) {
    const texto = description.replace(/<[^>]+>/g, '').replace(/&#32;|&nbsp;/g, ' ').replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>').replaceAll('&amp;', '&').replace(/\s+/g, ' ').trim();
    return {
        tipo, archivo: file.replace(/^.*\$PROJECT_DIR\$\//, ''), linea: line, gravedad: clase?.severity ?? '',
        elemento: elemento.replace(/\s+/g, ' '), texto
    };
}

/** Lo que puede mirar una regla de RUIDO. */
const CAMPOS = ['tipo', 'archivo', 'elemento', 'texto'];
const cumple = (regla, valor) => !regla || (typeof regla === 'string' ? regla === valor : regla.test(valor));
const ruidoDe = (a) => RUIDO.find((r) => CAMPOS.every((campo) => cumple(r[campo], a[campo])));

/** Los que no estaban en la base. Sin el número de línea, que cambia al editar más arriba. */
function nuevos(avisos, base) {
    const clave = (a) => [a.tipo, a.archivo, a.elemento, a.texto].join('\n'), quedan = new Map();
    for (const a of base) quedan.set(clave(a), (quedan.get(clave(a)) ?? 0) + 1);
    return avisos.filter((a) => {
        const n = quedan.get(clave(a)) ?? 0;
        quedan.set(clave(a), n - 1);
        return n <= 0;
    });
}

const recortar = (texto, n) => (texto.length > n ? `${texto.slice(0, n)}…` : texto);

async function main() {
    const idea = buscarIdea();
    const revision = op.contra && git(['rev-parse', '--verify', `${op.contra}^{commit}`]).trim();
    const contra = revision ? `, contra ${op.contra} (${revision.slice(0, 7)})` : '';
    console.log(`${basename(dirname(dirname(idea)))}${contra}`);
    let avisos, base = [];
    if (revision && freemem() > MEMORIA_PARA_DOS) {
        [avisos, base] = await Promise.all([inspeccionar(idea, 'copia'), inspeccionar(idea, 'base', revision)]);
    } else {
        avisos = await inspeccionar(idea, 'copia');
        if (revision) base = await inspeccionar(idea, 'base', revision);
    }
    if (revision) avisos = nuevos(avisos, base);

    const visibles = avisos.filter((a) => op.todo || !ruidoDe(a)), ocultos = new Map();
    if (!op.todo) {
        for (const r of avisos.map(ruidoDe).filter(Boolean)) ocultos.set(r.porque, (ocultos.get(r.porque) ?? 0) + 1);
    }
    for (const [tipo, grupo] of Object.entries(Object.groupBy(visibles, (a) => a.tipo))) {
        console.log(`\n${tipo} (${grupo.length}, ${grupo[0].gravedad})`);
        for (const a of grupo) {
            console.log(`   ${a.archivo}:${a.linea}  [${recortar(a.elemento, 50)}] ${recortar(a.texto, 220)}`);
        }
    }
    console.log(`\n${visibles.length} avisos${revision ? ' nuevos' : ''}`);
    for (const [porque, n] of ocultos) console.log(`   ${n} ocultos: ${porque}`);
    return visibles.length ? 1 : 0;
}

try {
    process.exitCode = await main();
} catch (error) {
    console.error(error.stderr ? String(error.stderr).trim() : error.message);
    process.exitCode = 2;
}
