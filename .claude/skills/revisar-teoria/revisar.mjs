/**
 * revisar.mjs — Qué falta revisar en la página de teoría, y en qué se apoya lo que dice. Node 22+, sin dependencias.
 *
 *   node .claude/skills/revisar-teoria/revisar.mjs [opciones]
 *
 * --leer SECCIÓN      muestra los párrafos en los dos idiomas, con su respaldo; `pendientes`: los que faltan
 * --anotar ID [R…]    da por revisado un párrafo (seccion:número) con esos respaldos, o con los que tenía
 * --enlaces           además, pide cada fuente para ver si sigue en línea
 *
 * Cada párrafo, punto de lista y fórmula es un bloque. registro.json guarda la huella del texto en los dos idiomas: si
 * cambia, el bloque queda pendiente. Lo mismo vale para los textos fijos que arma la página (STRINGS.theory).
 */
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';

const RAIZ = new URL('../../../', import.meta.url), REGISTRO = new URL('registro.json', import.meta.url);
const leer = (ruta) => readFileSync(new URL(ruta, RAIZ), 'utf8').replaceAll('\r\n', '\n');
const existe = (ruta) => existsSync(new URL(ruta, RAIZ));

/** Palabras de una frase a partir de las que cuesta seguirla. */
const FRASE_LARGA = 45;
/** Cuántas palabras del comienzo identifican a un bloque cuyo texto cambió. */
const COMIENZO = 5;
const ESPERA_MS = 20_000;
/** Los textos de la app que son teoría: de STRINGS, y con qué nombre de sección se muestran. */
const TEXTOS = 'textos';

/** Por término: cómo se lo usa, y cómo se lo explica. Se usa recién en el bloque que lo explica, o después. */
const TERMINOS = {
    invariante: [/\binvariantes?\b/i, /Hace falta un invariante, algo que/],
    arco: [/\barcos?\b/i, /son los arcos/],
    rulo: [/\brulos?\b/i, /deshacer un rulo/],
    'símbolo de un nudo': [/\d[⁰¹²³⁴]?[₀-₉]/, /símbolos, el número grande/],
    'signo de un cruce': [/\bsignos? de (los|un) cruce|suma de los signos/i, /tiene un signo, \+ o −/],
    'número de enlace': [/número de enlace/i, /el número de enlace es la mitad/],
    determinante: [/determinante del nudo/i, /se llama determinante del nudo/],
    alternante: [/\balternantes?\b/i, /el diagrama es alternante/],
    quiral: [/\bquiral/i, /se llama quiral/],
    género: [/\bgéneros?\b/i, /es su género/],
    primo: [/\bprimos?\b/i, /se llaman primos/],
    compuesto: [/\bcompuestos?\b/i, /son los compuestos/],
    puentes: [/\bpuentes\b/i, /número de puentes/],
    'índice de arcos': [/índice de arcos/i, /es un invariante: el índice de arcos/],
    muro: [/\bmuros?\b/i, /cruces por muros/],
    trenza: [/\btrenzas?\b/i, /Una trenza son varias hebras/],
    'índice de trenza': [/índice de trenza/i, /es un invariante, el índice de trenza/],
    'círculos de Seifert': [/círculos de Seifert/i, /Son los círculos de Seifert/],
};

// =========================================
// BLOQUES
// =========================================

const limpiar = (html) => html.replace(/<[^>]+>/g, ' ').replaceAll('&lt;', '<').replaceAll('&nbsp;', ' ')
    .replace(/\s+/g, ' ').replace(/ ([.,;:)])/g, '$1').replace(/\( /g, '(').trim();

/** Los bloques con texto de cada sección, en orden. */
function bloquesDe(html) {
    return [...html.matchAll(/<section id="([^"]+)">(.*?)<\/section>/gs)].flatMap(([, seccion, cuerpo]) => (
        [...cuerpo.matchAll(/<(p|li|dd|h2|h3|math)\b[^>]*>(.*?)<\/\1>/gs)]
            .map(([, etiqueta, adentro]) => ({seccion, etiqueta, texto: limpiar(adentro)}))
            .filter(({texto}) => texto)));
}

/** Los textos fijos, uno detrás de otro: { ruta, texto }. */
function textosDe(valor, ruta) {
    if (typeof valor === 'string') return [{ruta, texto: valor}];
    if (!valor || typeof valor !== 'object') return [];
    return Object.entries(valor).flatMap(([clave, v]) => textosDe(v, `${ruta}.${clave}`));
}

async function bloques() {
    const {TRANSLATIONS} = await import(new URL('src/ui/strings.js', RAIZ).href);
    const [es, en] = ['teoria.html', 'en/teoria.html'].map((ruta) => bloquesDe(leer(ruta)));
    const [textosEs, textosEn] = [TRANSLATIONS.es, TRANSLATIONS.en].map(({theory, encyclopedia}) => (
        [...textosDe(theory, 'theory'), ...textosDe(encyclopedia.explanations, 'encyclopedia.explanations')]));
    if (es.length !== en.length || textosEs.length !== textosEn.length) {
        throw new Error(`No hay los mismos párrafos en cada idioma: ${es.length} y ${en.length}, `
            + `y textos ${textosEs.length} y ${textosEn.length}. Ver tests/language.test.js`);
    }
    const numero = {};
    return [
        ...es.map((bloque, k) => ({...bloque, en: en[k].texto})),
        ...textosEs.map(({ruta, texto}, k) => ({seccion: TEXTOS, etiqueta: ruta, texto, en: textosEn[k].texto}))
            // Los más cortos son botones y títulos
            .filter(({texto}) => texto.split(' ').length > COMIENZO),
    ].filter(({etiqueta}) => !/^h[23]$/.test(etiqueta)).map((bloque) => {
        numero[bloque.seccion] = (numero[bloque.seccion] ?? 0) + 1;
        return {
            ...bloque, id: `${bloque.seccion}:${numero[bloque.seccion]}`,
            comienzo: bloque.texto.split(' ').slice(0, COMIENZO).join(' '),
            huella: createHash('sha256').update(`${bloque.texto}\n${bloque.en}`).digest('hex').slice(0, 12),
        };
    });
}

/** A cada bloque, su anotación: la de la misma huella, o la de uno que empezaba igual. Devuelve las que sobran. */
function emparejar(lista, registro) {
    const libres = new Set(registro);
    const tomar = (bloque, sirve) => {
        const nota = !bloque.nota && [...libres].find((n) => n.seccion === bloque.seccion && sirve(n));
        if (!nota) return;
        libres.delete(nota);
        bloque.nota = nota;
    };
    for (const bloque of lista) tomar(bloque, (n) => n.huella === bloque.huella);
    for (const bloque of lista) tomar(bloque, (n) => n.comienzo === bloque.comienzo);
    for (const bloque of lista) {
        bloque.estado = !bloque.nota ? 'nuevo' : bloque.nota.huella === bloque.huella ? 'revisado' : 'cambió';
    }
    return [...libres];
}

// =========================================
// CONTROLES
// =========================================

const SUBINDICES = '₀₁₂₃₄₅₆₇₈₉';
/** Los números de un texto, ordenados: el orden de las palabras cambia con el idioma. Los siglos no se comparan. */
const numeros = (texto) => (texto.replace(/\b\d+th century/g, '')
    .replace(/[₀-₉]/g, (c) => `_${SUBINDICES.indexOf(c)}`).match(/[\d_⁰¹²³⁴⁻]+/g) ?? []).sort().join(' ');

/** Lo que está mal en un respaldo, o null. */
function fallaDe(respaldo) {
    if (/^(https:\/\/\S+|razón: .+)$/.test(respaldo)) return null;
    const [, ruta, prueba] = /^((?:tests|src)\/[^:]+)(?:: (.+))?$/.exec(respaldo) ?? [];
    if (!ruta) return `respaldo que no se entiende: «${respaldo}»`;
    if (!existe(ruta)) return `no existe ${ruta}`;
    if (ruta.startsWith('src/')) return null;
    if (!prueba) return `falta el nombre de la prueba: ${ruta}`;
    // Las que se arman por nudo (test(`…: ${nombre}`)) se citan por el comienzo
    const codigo = leer(ruta);
    if (codigo.includes(`test('${prueba}'`) || codigo.includes(`test(\`${prueba}`)) return null;
    return `${ruta} no tiene la prueba «${prueba}»`;
}

function controlar(lista) {
    const errores = [], avisos = [];
    const app = {
        es: leer('index.html') + leer('src/ui/strings-es.js'),
        en: leer('en/index.html') + leer('src/ui/strings-en.js')
    };
    for (const {id, texto, en, nota, etiqueta} of lista) {
        const respaldos = nota?.respaldo ?? [];
        for (const falla of respaldos.map(fallaDe).filter(Boolean)) errores.push(`${id}: ${falla}`);
        if (/\b(1[5-9]|20)\d\d\b/.test(texto) && !respaldos.some((r) => r.startsWith('https://'))) {
            errores.push(`${id}: tiene un año, y ninguna fuente`);
        }
        if (numeros(texto) !== numeros(en)) {
            errores.push(`${id}: números distintos: ${numeros(texto)} / ${numeros(en)}`);
        }
        for (const [idioma, contenido, comillas] of [['es', texto, /«([^»?¿]+)»/g], ['en', en, /“([^”?]+)”/g]]) {
            for (const [, nombre] of contenido.matchAll(comillas)) {
                if (!app[idioma].toLowerCase().includes(nombre.toLowerCase().replace(/,$/, ''))) {
                    errores.push(`${id}: «${nombre}» no está en la app (${idioma})`);
                }
            }
        }
        for (const [idioma, contenido] of [['es', texto], ['en', en]]) {
            if (etiqueta === 'math') continue;
            for (const frase of contenido.split(/(?<=[.:;?]) /)) {
                const palabras = frase.split(' ').length;
                if (palabras > FRASE_LARGA) avisos.push(`${id} (${idioma}): frase de ${palabras} palabras: ${frase}`);
            }
        }
    }
    const pagina = lista.filter(({seccion}) => seccion !== TEXTOS);
    for (const [termino, [uso, explicacion]] of Object.entries(TERMINOS)) {
        const explicado = pagina.findIndex(({texto}) => explicacion.test(texto));
        const usado = pagina.findIndex(({texto}) => uso.test(texto));
        if (explicado < 0) errores.push(`«${termino}»: no encuentro dónde se explica (TERMINOS)`);
        else if (usado >= 0 && usado < explicado) {
            errores.push(`«${termino}» se usa en ${pagina[usado].id} y se explica en ${pagina[explicado].id}`);
        }
    }
    return {errores, avisos};
}

/** Las fuentes que no responden. Un sitio que rechaza programas (403, 429) no cuenta como caído. */
async function caidas(lista) {
    const respaldos = lista.flatMap(({nota}) => nota?.respaldo ?? []);
    const direcciones = [...new Set(respaldos.filter((r) => r.startsWith('http')))];
    const respuestas = await Promise.all(direcciones.map(async (url) => {
        try {
            const {status} = await fetch(url, {
                signal: AbortSignal.timeout(ESPERA_MS), headers: {'User-Agent': 'Mozilla/5.0 (link check)'},
            });
            if (status < 400) return null;
            return `${[403, 429].includes(status) ? 'sin poder ver' : 'CAÍDA'} (${status}) ${url}`;
        } catch (error) {
            return `sin respuesta (${error.name}) ${url}`;
        }
    }));
    console.log(`\n${direcciones.length} fuentes en línea:`);
    return respuestas.filter(Boolean);
}

// =========================================
// ÓRDENES
// =========================================

function mostrar({id, estado, texto, en, nota}) {
    console.log(`\n── ${id} · ${estado}${nota ? ` · ${nota.revisado}` : ''}\n${texto}\n   ${en}`);
    for (const respaldo of nota?.respaldo ?? []) console.log(`   ← ${respaldo}`);
}

/** Guarda en el orden de la página, para que las diferencias en git se lean bien. */
function guardar(lista, sobrantes) {
    const notas = [...lista.flatMap(({nota}) => (nota ? [nota] : [])), ...sobrantes];
    writeFileSync(REGISTRO, `${JSON.stringify(notas, null, 2)}\n`);
}

function anotar(lista, sobrantes, id, respaldo) {
    const bloque = lista.find((b) => b.id === id);
    if (!bloque) throw new Error(`No hay ningún párrafo ${id}`);
    const nuevo = respaldo.length ? respaldo : bloque.nota?.respaldo;
    if (!nuevo) throw new Error(`${id} no tiene respaldo: hay que decir cuál`);
    const fallas = nuevo.map(fallaDe).filter(Boolean);
    if (fallas.length) throw new Error(fallas.join('; '));
    const {seccion, comienzo, huella} = bloque;
    bloque.nota = {seccion, comienzo, huella, revisado: new Date().toISOString().slice(0, 10), respaldo: nuevo};
    guardar(lista, sobrantes);
    console.log(`${id} anotado`);
}

async function principal() {
    const {values: op, positionals} = parseArgs({
        allowPositionals: true,
        options: {leer: {type: 'string'}, anotar: {type: 'string'}, enlaces: {type: 'boolean'}},
    });
    const lista = await bloques(), registro = existsSync(REGISTRO) ? JSON.parse(readFileSync(REGISTRO, 'utf8')) : [];
    const sobrantes = emparejar(lista, registro), pendientes = lista.filter(({estado}) => estado !== 'revisado');
    if (op.anotar) return anotar(lista, sobrantes, op.anotar, positionals);
    if (op.leer) {
        const elegidos = op.leer === 'pendientes' ? pendientes : lista.filter(({seccion}) => seccion === op.leer);
        if (elegidos.length === 0 && op.leer !== 'pendientes') {
            throw new Error(`Secciones: ${[...new Set(lista.map(({seccion}) => seccion))].join(', ')}`);
        }
        return elegidos.forEach(mostrar);
    }
    const {errores, avisos} = controlar(lista);
    for (const {id, estado, comienzo} of pendientes) console.log(`PENDIENTE ${id} (${estado}): ${comienzo}…`);
    for (const {seccion, comienzo} of sobrantes) {
        console.log(`SOBRA en el registro, ${seccion}: «${comienzo}…». Si se quitó de la página, borrarlo`);
    }
    for (const error of errores) console.log(`ERROR ${error}`);
    for (const aviso of avisos) console.log(`aviso ${aviso}`);
    if (op.enlaces) for (const linea of await caidas(lista)) console.log(linea);
    console.log(`\n${lista.length - pendientes.length} de ${lista.length} párrafos revisados, `
        + `${errores.length} errores, ${avisos.length} avisos.`);
    if (pendientes.length + sobrantes.length + errores.length) process.exitCode = 1;
}

try {
    await principal();
} catch (error) {
    console.error(error.message);
    process.exitCode = 2;
}
