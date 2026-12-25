/**
 * review.mjs — Qué falta revisar en la página de teoría, y en qué se apoya lo que dice. Node 22+, sin dependencias.
 *
 *   node .claude/skills/review-theory/review.mjs [opciones]
 *
 * --read SECCIÓN      muestra los párrafos en los dos idiomas, con su respaldo; `pending`: los que faltan
 * --record ID [R…]    da por revisado un párrafo (sección:número) con esos respaldos, o con los que tenía
 * --links             además, pide cada fuente para ver si sigue en línea
 *
 * Cada párrafo, punto de lista y fórmula es un bloque. records.json guarda la huella del texto en los dos idiomas: si
 * cambia, el bloque queda pendiente. Lo mismo vale para los textos fijos que arma la página (STRINGS.theory).
 */
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';

const ROOT = new URL('../../../', import.meta.url), RECORDS = new URL('records.json', import.meta.url);
const read = (path) => readFileSync(new URL(path, ROOT), 'utf8').replaceAll('\r\n', '\n');
const exists = (path) => existsSync(new URL(path, ROOT));

/** Palabras de una frase a partir de las que cuesta seguirla. */
const LONG_SENTENCE = 45;
/** Cuántas palabras del comienzo identifican a un bloque cuyo texto cambió. */
const OPENING_WORDS = 5;
const WAIT_MS = 20_000;
/** Los textos de la app que son teoría: de STRINGS, y con qué nombre de sección se muestran. */
const TEXTS = 'texts';

/** Por término: cómo se lo usa, y cómo se lo explica. Se usa recién en el bloque que lo explica, o después. */
const TERMS = {
    component: [/\bcomponentes?\b/i, /cada una es una componente/],
    invariant: [/\binvariantes?\b/i, /Hace falta un invariante, algo que/],
    arc: [/\barcos?\b/i, /son los arcos/],
    loop: [/\brulos?\b/i, /deshacer un rulo/],
    'símbolo de un nudo': [/\d[⁰¹²³⁴]?[₀-₉]/, /símbolos, el número grande/],
    'signo de un cruce': [/\bsignos? de (los|un) cruce|suma de los signos/i, /tiene un signo, \+ o −/],
    'número de enlace': [/número de enlace/i, /el número de enlace es la mitad/],
    determinant: [/determinante del nudo/i, /se llama determinante del nudo/],
    alternating: [/\balternantes?\b/i, /el diagrama es alternante/],
    chiral: [/\bquiral/i, /se llama quiral/],
    genus: [/\bgéneros?\b/i, /es su género/],
    prime: [/\bprimos?\b/i, /se llaman primos/],
    composite: [/\bcompuestos?\b/i, /son los compuestos/],
    bridges: [/\bpuentes\b/i, /número de puentes/],
    'índice de arcos': [/índice de arcos/i, /es un invariante: el índice de arcos/],
    wall: [/\bmuros?\b/i, /cruces por muros/],
    braid: [/\btrenzas?\b/i, /Una trenza son varias hebras/],
    'índice de trenza': [/índice de trenza/i, /es un invariante, el índice de trenza/],
    'círculos de Seifert': [/círculos de Seifert/i, /Son los círculos de Seifert/],
};

// =========================================
// BLOQUES
// =========================================

const clean = (html) => html.replace(/<[^>]+>/g, ' ').replaceAll('&lt;', '<').replaceAll('&nbsp;', ' ')
    .replace(/\s+/g, ' ').replace(/ ([.,;:)])/g, '$1').replace(/\( /g, '(').trim();

/** Los bloques con texto de cada sección, en orden. */
function blocksOf(html) {
    return [...html.matchAll(/<section id="([^"]+)">(.*?)<\/section>/gs)].flatMap(([, section, body]) => (
        [...body.matchAll(/<(p|li|dd|h2|h3|math)\b[^>]*>(.*?)<\/\1>/gs)]
            .map(([, tag, inner]) => ({section, tag, text: clean(inner)}))
            .filter(({text}) => text)));
}

/** Los textos fijos, uno detrás de otro: { ruta, texto }. */
function textsOf(value, path) {
    if (typeof value === 'string') return [{path, text: value}];
    if (!value || typeof value !== 'object') return [];
    return Object.entries(value).flatMap(([key, v]) => textsOf(v, `${path}.${key}`));
}

async function blocks() {
    const {TRANSLATIONS} = await import(new URL('src/ui/strings.js', ROOT).href);
    const [es, en] = ['theory.html', 'en/theory.html'].map((path) => blocksOf(read(path)));
    const [textsEs, textsEn] = [TRANSLATIONS.es, TRANSLATIONS.en].map(({theory, encyclopedia}) => (
        [...textsOf(theory, 'theory'), ...textsOf(encyclopedia.explanations, 'encyclopedia.explanations')]));
    if (es.length !== en.length || textsEs.length !== textsEn.length) {
        throw new Error(`No hay los mismos párrafos en cada idioma: ${es.length} y ${en.length}, `
            + `y textos ${textsEs.length} y ${textsEn.length}. Ver tests/language.test.js`);
    }
    const counters = {};
    return [
        ...es.map((block, k) => ({...block, en: en[k].text})),
        ...textsEs.map(({path, text}, k) => ({section: TEXTS, tag: path, text, en: textsEn[k].text}))
            // Los más cortos son botones y títulos
            .filter(({text}) => text.split(' ').length > OPENING_WORDS),
    ].filter(({tag}) => !/^h[23]$/.test(tag)).map((block) => {
        counters[block.section] = (counters[block.section] ?? 0) + 1;
        return {
            ...block, id: `${block.section}:${counters[block.section]}`,
            opening: block.text.split(' ').slice(0, OPENING_WORDS).join(' '),
            hash: createHash('sha256').update(`${block.text}\n${block.en}`).digest('hex').slice(0, 12),
        };
    });
}

/** A cada bloque, su anotación: la de la misma huella, o la de uno que empezaba igual. Devuelve las que sobran. */
function matchNotes(list, records) {
    const free = new Set(records);
    const take = (block, accepts) => {
        const note = !block.note && [...free].find((n) => n.section === block.section && accepts(n));
        if (!note) return;
        free.delete(note);
        block.note = note;
    };
    for (const block of list) take(block, (n) => n.hash === block.hash);
    for (const block of list) take(block, (n) => n.opening === block.opening);
    for (const block of list) {
        block.state = !block.note ? 'nuevo' : block.note.hash === block.hash ? 'revisado' : 'cambió';
    }
    return [...free];
}

// =========================================
// CONTROLES
// =========================================

const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉';
/** Los números de un texto, ordenados: el orden de las palabras cambia con el idioma. Los siglos no se comparan. */
const numbers = (text) => (text.replace(/\b\d+th century/g, '')
    .replace(/[₀-₉]/g, (c) => `_${SUBSCRIPTS.indexOf(c)}`).match(/[\d_⁰¹²³⁴⁻]+/g) ?? []).sort().join(' ');

/** Lo que está mal en un respaldo, o null. */
function problemWith(support) {
    if (/^(https:\/\/\S+|razón: .+)$/.test(support)) return null;
    const [, path, test] = /^((?:tests|src)\/[^:]+)(?:: (.+))?$/.exec(support) ?? [];
    if (!path) return `respaldo que no se entiende: «${support}»`;
    if (!exists(path)) return `no existe ${path}`;
    if (path.startsWith('src/')) return null;
    if (!test) return `falta el nombre de la prueba: ${path}`;
    // Las que se arman por nudo (test(`…: ${name}`)) se citan por el comienzo
    const code = read(path);
    if (code.includes(`test('${test}'`) || code.includes(`test(\`${test}`)) return null;
    return `${path} no tiene la prueba «${test}»`;
}

function check(list) {
    const errors = [], notices = [];
    const app = {
        es: read('index.html') + read('src/ui/strings-es.js'),
        en: read('en/index.html') + read('src/ui/strings-en.js')
    };
    for (const {id, text, en, note, tag} of list) {
        const supports = note?.support ?? [];
        for (const problem of supports.map(problemWith).filter(Boolean)) errors.push(`${id}: ${problem}`);
        if (/\b(1[5-9]|20)\d\d\b/.test(text) && !supports.some((r) => r.startsWith('https://'))) {
            errors.push(`${id}: tiene un año, y ninguna fuente`);
        }
        if (numbers(text) !== numbers(en)) {
            errors.push(`${id}: números distintos: ${numbers(text)} / ${numbers(en)}`);
        }
        for (const [language, content, quotes] of [['es', text, /«([^»?¿]+)»/g], ['en', en, /“([^”?]+)”/g]]) {
            for (const [, name] of content.matchAll(quotes)) {
                if (!app[language].toLowerCase().includes(name.toLowerCase().replace(/,$/, ''))) {
                    errors.push(`${id}: «${name}» no está en la app (${language})`);
                }
            }
        }
        for (const [language, content] of [['es', text], ['en', en]]) {
            if (tag === 'math') continue;
            for (const sentence of content.split(/(?<=[.:;?]) /)) {
                const words = sentence.split(' ').length;
                if (words > LONG_SENTENCE) notices.push(`${id} (${language}): frase de ${words} palabras: ${sentence}`);
            }
        }
    }
    const page = list.filter(({section}) => section !== TEXTS);
    for (const [term, [use, explanation]] of Object.entries(TERMS)) {
        const explained = page.findIndex(({text}) => explanation.test(text));
        const used = page.findIndex(({text}) => use.test(text));
        if (explained < 0) errors.push(`«${term}»: no encuentro dónde se explica (TERMS)`);
        else if (used >= 0 && used < explained) {
            errors.push(`«${term}» se usa en ${page[used].id} y se explica en ${page[explained].id}`);
        }
    }
    return {errors, notices};
}

/** Las fuentes que no responden. Un sitio que rechaza programas (403, 429) no cuenta como caído. */
async function brokenLinks(list) {
    const supports = list.flatMap(({note}) => note?.support ?? []);
    const addresses = [...new Set(supports.filter((r) => r.startsWith('http')))];
    const responses = await Promise.all(addresses.map(async (url) => {
        try {
            const {status} = await fetch(url, {
                signal: AbortSignal.timeout(WAIT_MS), headers: {'User-Agent': 'Mozilla/5.0 (link check)'},
            });
            if (status < 400) return null;
            return `${[403, 429].includes(status) ? 'sin poder ver' : 'CAÍDA'} (${status}) ${url}`;
        } catch (error) {
            return `sin respuesta (${error.name}) ${url}`;
        }
    }));
    console.log(`\n${addresses.length} fuentes en línea:`);
    return responses.filter(Boolean);
}

// =========================================
// ÓRDENES
// =========================================

function show({id, state, text, en, note}) {
    console.log(`\n── ${id} · ${state}${note ? ` · ${note.reviewed}` : ''}\n${text}\n   ${en}`);
    for (const support of note?.support ?? []) console.log(`   ← ${support}`);
}

/** Guarda en el orden de la página, para que las diferencias en git se lean bien. */
function save(list, unused) {
    const notes = [...list.flatMap(({note}) => (note ? [note] : [])), ...unused];
    writeFileSync(RECORDS, `${JSON.stringify(notes, null, 2)}\n`);
}

function record(list, unused, id, support) {
    const block = list.find((b) => b.id === id);
    if (!block) throw new Error(`No hay ningún párrafo ${id}`);
    const fresh = support.length ? support : block.note?.support;
    if (!fresh) throw new Error(`${id} no tiene respaldo: hay que decir cuál`);
    const failures = fresh.map(problemWith).filter(Boolean);
    if (failures.length) throw new Error(failures.join('; '));
    const {section, opening, hash} = block;
    block.note = {section, opening, hash, reviewed: new Date().toISOString().slice(0, 10), support: fresh};
    save(list, unused);
    console.log(`${id} anotado`);
}

async function main() {
    const {values: op, positionals} = parseArgs({
        allowPositionals: true,
        options: {read: {type: 'string'}, record: {type: 'string'}, links: {type: 'boolean'}},
    });
    const list = await blocks(), records = existsSync(RECORDS) ? JSON.parse(readFileSync(RECORDS, 'utf8')) : [];
    const unused = matchNotes(list, records), pending = list.filter(({state}) => state !== 'revisado');
    if (op.record) return record(list, unused, op.record, positionals);
    if (op.read) {
        const chosen = op.read === 'pending' ? pending : list.filter(({section}) => section === op.read);
        if (chosen.length === 0 && op.read !== 'pending') {
            throw new Error(`Secciones: ${[...new Set(list.map(({section}) => section))].join(', ')}`);
        }
        return chosen.forEach(show);
    }
    const {errors, notices} = check(list);
    for (const {id, state, opening} of pending) console.log(`PENDIENTE ${id} (${state}): ${opening}…`);
    for (const {section, opening} of unused) {
        console.log(`SOBRA en el registro, ${section}: «${opening}…». Si se quitó de la página, borrarlo`);
    }
    for (const error of errors) console.log(`ERROR ${error}`);
    for (const notice of notices) console.log(`aviso ${notice}`);
    if (op.links) for (const line of await brokenLinks(list)) console.log(line);
    console.log(`\n${list.length - pending.length} de ${list.length} párrafos revisados, `
        + `${errors.length} errores, ${notices.length} avisos.`);
    if (pending.length + unused.length + errors.length) process.exitCode = 1;
}

try {
    await main();
} catch (error) {
    console.error(error.message);
    process.exitCode = 2;
}
