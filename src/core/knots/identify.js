/**
 * identify.js — Qué nudo es un diagrama: se comparan sus polinomios de Alexander y de Jones con los de la enciclopedia.
 * En un enlace, los de Jones y los números de enlace.
 *
 * Que coincidan no siempre alcanza: hay nudos distintos con los mismos. Pero entre los que se dibujan con hasta ocho
 * cruces, primos o sumas de primos, no hay dos iguales (tests/drawing.test.js). Con uno de esos dibujos la respuesta es
 * segura.
 */

import {alexanderOf, normalize} from '../topology/alexander.js';
import {findCrossings, FRONT, linkingNumbers} from '../topology/crossings.js';
import {jonesPolynomial} from '../topology/jones.js';
import {buildKnot} from './catalog.js';
import {ENCYCLOPEDIA} from './encyclopedia.js';

/** Todos los nudos que se dibujan con hasta estos cruces están en la tabla. */
export const COMPLETE_CROSSINGS = 8;
/** Hasta acá se comprobó que solo el círculo tiene polinomio de Jones 1 (Tuzun y Sikora). */
const TRIVIAL_CROSSINGS = 22;

/**
 * Lo que se sabe de una pieza de un dibujo: las cuerdas que se cruzan entre sí, directa o indirectamente.
 * @typedef {Object} Identity
 * @property {number} components
 * @property {import('./encyclopedia.js').EncyclopediaEntry[]} entries — vacía: ninguno coincide; más de uno: atados uno
 *   a continuación del otro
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
        const alexander = alexanderOf(knot, crossings), jones = jonesPolynomial(knot, crossings);
        return {entry, key: keyOf(knot, crossings), alexander, jones};
    });
    const found = new Map(items.map(({entry, key}) => [key, [entry]]));
    // Los polinomios de una suma son el producto. Con hasta ocho cruces entran dos, y no tres
    const knots = items.filter(({entry}) => entry.components === 1 && entry.crossings > 0);
    knots.forEach((a, i) => {
        for (const b of knots.slice(i)) {
            if (a.entry.crossings + b.entry.crossings > COMPLETE_CROSSINGS) break;
            for (const other of [b.jones, mirror(b.jones)]) {
                const jones = {
                    lowest: a.jones.lowest + other.lowest,
                    coefficients: multiply(a.jones.coefficients, other.coefficients),
                };
                found.set(knotKey(normalize(multiply(a.alexander, b.alexander)), jones), [a.entry, b.entry]);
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
                ...c, overComponent: components.indexOf(c.overComponent),
                underComponent: components.indexOf(c.underComponent),
            })),
        };
    });
}

/**
 * @param {{components: Object[]}} knot
 * @param {import('../topology/crossings.js').Crossing[]} crossings
 */
function keyOf(knot, crossings) {
    const jones = jonesPolynomial(knot, crossings), {length} = knot.components;
    return length === 1 ? knotKey(alexanderOf(knot, crossings), jones)
        : linkKey(linkingNumbers(crossings, length), jones);
}

/**
 * Lo mismo para un nudo y su imagen en el espejo.
 * @param {number[]} alexander — normalizado
 * @param {import('../topology/jones.js').Jones} jones
 */
function knotKey(alexander, jones) {
    const sides = [jones, mirror(jones)].map(({lowest, coefficients}) => [lowest, ...coefficients].join());
    return [1, alexander, sides.sort()[0]].join('|');
}

/**
 * Lo mismo para un enlace, su imagen en el espejo, y cualquier sentido de sus cuerdas, que en un dibujo es casual. El
 * sentido corre los exponentes de Jones, así que solo cuentan los coeficientes, y cambia el signo de los números de
 * enlace.
 * @param {number[]} linking — por par de cuerdas
 * @param {import('../topology/jones.js').Jones} jones
 */
function linkKey(linking, jones) {
    const sides = [jones, mirror(jones)].map(({coefficients}) => coefficients.join());
    return ['enlace', linking.map(Math.abs).sort((a, b) => a - b), sides.sort()[0]].join('|');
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
