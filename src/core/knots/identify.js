/**
 * identify.js — Qué nudo es un diagrama: se comparan sus polinomios de Alexander y de Jones con los de la enciclopedia.
 *
 * Que coincidan no siempre alcanza: hay nudos distintos con los mismos. Pero entre los que se dibujan con hasta ocho cruces,
 * primos o sumas de primos, no hay dos iguales (tests/drawing.test.js). Con uno de esos dibujos la respuesta es segura.
 */

import {alexanderOf, normalize} from '../topology/alexander.js';
import {findCrossings} from '../topology/crossings.js';
import {jonesPolynomial} from '../topology/jones.js';
import {buildKnot} from './catalog.js';
import {ENCYCLOPEDIA} from './encyclopedia.js';

/** Todos los nudos que se dibujan con hasta estos cruces están en la tabla. */
export const COMPLETE_CROSSINGS = 8;
/** Hasta acá se comprobó que solo el círculo tiene polinomio de Jones 1 (Tuzun y Sikora). */
const TRIVIAL_CROSSINGS = 22;
/** Desde donde se ven los diagramas de la enciclopedia. */
const FRONT = Object.freeze([0, 0, 1]);

/**
 * Lo que se sabe de una pieza de un dibujo: las cuerdas que se cruzan entre sí, directa o indirectamente.
 * @typedef {Object} Identity
 * @property {number} components
 * @property {import('./encyclopedia.js').EncyclopediaEntry[]} entries — vacía: ninguno coincide; más de uno: atados uno a
 *   continuación del otro
 * @property {boolean} unlinked — varias cuerdas, con los polinomios de unos círculos sueltos
 * @property {boolean} certain — es ese, y no otro con los mismos polinomios
 */

/**
 * @param {number} componentCount
 * @param {import('../topology/crossings.js').Crossing[]} crossings — de una misma vista
 * @returns {Identity[]} uno por pieza
 */
export function identify(componentCount, crossings) {
    return piecesOf(componentCount, crossings).map(({components, crossings: own}) => {
        const key = keyOf({components}, own), entries = table().get(key) ?? [];
        const isKnot = components.length === 1, trivial = isKnot && entries[0]?.crossings === 0;
        return {
            components: components.length, entries,
            unlinked: !isKnot && key === keyOf({components}, []),
            certain: isKnot && own.length <= (trivial ? TRIVIAL_CROSSINGS : COMPLETE_CROSSINGS),
        };
    });
}

/**
 * Los nudos de la tabla y sus sumas, por sus polinomios. Se arma la primera vez que hace falta.
 * @type {Map<string, import('./encyclopedia.js').EncyclopediaEntry[]>|null}
 */
let cachedTable = null;

/** @returns {Map<string, import('./encyclopedia.js').EncyclopediaEntry[]>} */
export function table() {
    if (cachedTable) return cachedTable;
    const items = ENCYCLOPEDIA.map((entry) => {
        const knot = buildKnot(entry), crossings = findCrossings(knot, FRONT);
        return {entry, alexander: alexanderOf(knot, crossings), jones: jonesPolynomial(knot, crossings)};
    });
    const found = new Map(items.map(({entry, alexander, jones}) => [polynomialsKey(entry.components, alexander, jones), [entry]]));
    // Los polinomios de una suma son el producto. Con hasta ocho cruces entran dos, y no tres
    const knots = items.filter(({entry}) => entry.components === 1 && entry.crossings > 0);
    knots.forEach((a, i) => {
        for (const b of knots.slice(i)) {
            if (a.entry.crossings + b.entry.crossings > COMPLETE_CROSSINGS) break;
            for (const other of [b.jones, mirror(b.jones)]) {
                const jones = {lowest: a.jones.lowest + other.lowest, coefficients: multiply(a.jones.coefficients, other.coefficients)};
                found.set(polynomialsKey(1, normalize(multiply(a.alexander, b.alexander)), jones), [a.entry, b.entry]);
            }
        }
    });
    return cachedTable = found;
}

/**
 * Las cuerdas que se cruzan van juntas; las demás se pueden separar.
 * @param {number} componentCount
 * @param {import('../topology/crossings.js').Crossing[]} crossings
 * @returns {{components: number[], crossings: import('../topology/crossings.js').Crossing[]}[]}
 */
function piecesOf(componentCount, crossings) {
    const group = Array.from({length: componentCount}, (_, c) => c);
    for (const {overComponent, underComponent} of crossings) {
        const [from, to] = [group[overComponent], group[underComponent]];
        group.forEach((g, c) => {
            if (g === from) group[c] = to;
        });
    }
    return [...new Set(group)].map((id) => {
        const components = group.flatMap((g, c) => (g === id ? [c] : []));
        return {
            components,
            crossings: crossings.filter((c) => group[c.overComponent] === id).map((c) => ({
                ...c, overComponent: components.indexOf(c.overComponent), underComponent: components.indexOf(c.underComponent),
            })),
        };
    });
}

/**
 * @param {{components: Object[]}} knot
 * @param {import('../topology/crossings.js').Crossing[]} crossings
 */
function keyOf(knot, crossings) {
    return polynomialsKey(knot.components.length, alexanderOf(knot, crossings), jonesPolynomial(knot, crossings));
}

/**
 * Lo mismo para un nudo y su imagen en el espejo. En un enlace, los exponentes de Jones dependen del sentido de cada
 * cuerda, que en un dibujo es casual: solo cuentan los coeficientes.
 * @param {number} components
 * @param {number[]} alexander — normalizado
 * @param {import('../topology/jones.js').Jones} jones
 */
function polynomialsKey(components, alexander, jones) {
    const sides = [jones, mirror(jones)].map(({lowest, coefficients}) => [components === 1 ? lowest : '', ...coefficients].join());
    return components === 1 ? [components, alexander, sides.sort()[0]].join('|') : [components, sides.sort()[0]].join('|');
}

/** El de la imagen en el espejo. @param {import('../topology/jones.js').Jones} jones */
function mirror({lowest, coefficients}) {
    return {lowest: 0 - lowest - 2 * (coefficients.length - 1), coefficients: coefficients.toReversed()};
}

/**
 * Producto de polinomios.
 * @param {number[]} a
 * @param {number[]} b
 */
function multiply(a, b) {
    const product = new Array(a.length + b.length - 1).fill(0);
    a.forEach((v, i) => b.forEach((w, k) => {
        product[i + k] += v * w;
    }));
    return product;
}
