/**
 * jsdoc.mjs — Revisa que el JSDoc de cada función nombre todos sus parámetros, con su tipo y en orden.
 *
 * Mira las funciones del módulo y los métodos de sus clases, no las que se definen adentro de otra función.
 * Se apoya en el formato del proyecto: las del módulo empiezan en la primera columna y los métodos, en la quinta.
 */

const FUNCTION = /^(?:export )?(?:default )?(?:async )?function\*? ?(\w*)(?=\()/gm;
const METHOD = /^ {4}(?:static |async |get |set |\*)*(#?\w+)(?=\()/gm;
const ARROW = /^(?:export )?const (\w+) = (?:async )?(?=\(|\w+ =>)/gm;
const NOT_METHODS = new Set(['if', 'for', 'while', 'switch', 'catch']);

/**
 * Funciones con parámetros, con lo que le falta al JSDoc de cada una.
 * @param {string} source — código de un módulo
 * @returns {{name: string, line: number, start: number, params: string[], doc: string|null, problems: string[]}[]}
 */
export function functionsOf(source) {
    const code = blank(source), found = [];
    for (const [pattern, kind] of [[FUNCTION, 'function'], [METHOD, 'method'], [ARROW, 'arrow']]) {
        for (const match of code.matchAll(pattern)) {
            const open = match.index + match[0].length, name = match[1];
            let params;
            if (code[open] === '(') {
                const close = closing(code, open), after = code.slice(close + 1);
                if (kind === 'method' && (NOT_METHODS.has(name) || !/^\s*\{/.test(after))) continue;
                if (kind === 'arrow' && !/^\s*=>/.test(after)) continue;
                params = split(code.slice(open + 1, close));
            } else params = [/^\w+/.exec(code.slice(open))[0]];
            if (params.length === 0) continue;
            const doc = docBefore(source, match.index);
            found.push({
                name, start: match.index, line: source.slice(0, match.index).split('\n').length, params, doc,
                problems: problemsOf(params, doc),
            });
        }
    }
    return found.sort((a, b) => a.start - b.start);
}

/**
 * @param {string[]} params — como están en la firma, sin valores por defecto
 * @param {string|null} doc
 * @returns {string[]}
 */
function problemsOf(params, doc) {
    if (doc === null) return ['no tiene JSDoc'];
    const tags = paramTags(doc), own = tags.filter(({name}) => !name.includes('.')), problems = [];
    params.forEach((param, i) => {
        const tag = own[i];
        if (!tag) problems.push(`falta @param de ${param}`);
        else if (!tag.type) problems.push(`@param ${tag.name} no tiene tipo`);
        else if (/^\w+$/.test(param) && tag.name !== param) problems.push(`@param ${tag.name} debería ser ${param}`);
        else if (param.startsWith('{') && /^(\{|Object$)/.test(tag.type)) {
            for (const key of keysOf(param)) {
                if (!new RegExp(`\\b${key}\\b`).test(doc)) problems.push(`falta ${key} en @param ${tag.name}`);
            }
        }
    });
    for (const {name} of own.slice(params.length)) problems.push(`sobra @param ${name}`);
    return problems;
}

/**
 * @param {string} pattern — un parámetro que se desarma: `{a, b: c, d = 1}`
 * @returns {string[]}
 */
function keysOf(pattern) {
    return split(pattern.slice(1, -1)).map((part) => /^\w+/.exec(part)?.[0]).filter(Boolean);
}

/**
 * @param {string} doc
 * @returns {{type: string, name: string}[]}
 */
function paramTags(doc) {
    return [...doc.matchAll(/@param\b\s*/g)].map(({index, 0: tag}) => {
        let from = index + tag.length, type = '';
        if (doc[from] === '{') {
            const close = closing(doc, from);
            type = doc.slice(from + 1, close).trim();
            from = close + 1;
        }
        return {type, name: /^[\s*]*\[?([\w.]+)/.exec(doc.slice(from))?.[1] ?? ''};
    });
}

/**
 * El comentario JSDoc pegado a lo que empieza en `start`; null si no hay.
 * @param {string} source
 * @param {number} start
 * @returns {string|null}
 */
function docBefore(source, start) {
    const before = /^[\s\S]*\*\/(?=[ \t]*\n$)/.exec(source.slice(0, start))?.[0];
    if (!before) return null;   // con una línea en blanco en el medio, el comentario es de otra cosa
    const doc = before.slice(before.lastIndexOf('/*'));
    return doc.startsWith('/**') ? doc : null;
}

/**
 * Parte por las comas de afuera y descarta los valores por defecto.
 * @param {string} list
 * @returns {string[]}
 */
function split(list) {
    const parts = [''];
    let depth = 0;
    for (const c of list) {
        if ('([{'.includes(c)) depth++;
        if (')]}'.includes(c)) depth--;
        if (c === ',' && depth === 0) parts.push('');
        else parts[parts.length - 1] += c;
    }
    return parts.map((part) => withoutDefault(part).trim().replace(/^\.{3}/, '')).filter(Boolean);
}

/**
 * @param {string} param
 * @returns {string}
 */
function withoutDefault(param) {
    let depth = 0;
    for (let i = 0; i < param.length; i++) {
        if ('([{'.includes(param[i])) depth++;
        if (')]}'.includes(param[i])) depth--;
        if (param[i] === '=' && depth === 0) return param.slice(0, i);
    }
    return param;
}

/**
 * @param {string} text
 * @param {number} open — dónde está lo que abre: paréntesis, corchete o llave
 * @returns {number} dónde se cierra
 */
function closing(text, open) {
    let depth = 0;
    for (let i = open; i < text.length; i++) {
        if ('([{'.includes(text[i])) depth++;
        if (')]}'.includes(text[i]) && --depth === 0) return i;
    }
    return text.length;
}

/**
 * El mismo código con comentarios, textos y expresiones regulares en blanco: las posiciones no cambian.
 * @param {string} source
 * @returns {string}
 */
function blank(source) {
    return source.replace(TOKEN, (text) => text.replace(/[^\n]/g, ' '));
}

/** Lo que no es código: comentarios, textos, plantillas y expresiones regulares. */
const TOKEN = new RegExp([
    /\/\/[^\n]*|\/\*[\s\S]*?\*\//,
    /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\[\s\S])*`/,
    /(?<=[(,=:[!&|?{};>]\s*|return )\/(?![/*])(?:[^/\\\n[]|\\.|\[(?:[^\]\\\n]|\\.)*\])+\/\w*/,
].map(({source}) => source).join('|'), 'g');
