/**
 * identify.js — Qué nudo es un diagrama: se comparan sus polinomios de Alexander y de Jones con los de la enciclopedia.
 * En un enlace, los de Jones y los números de enlace, y también se busca entre los tóricos.
 *
 * Que coincidan no siempre alcanza: hay nudos distintos con los mismos. Pero están todos los que se dibujan con hasta
 * diez cruces, primos o sumas de primos: con uno de esos dibujos la respuesta es segura, o queda entre dos.
 */

import {alexanderOf, normalize} from '../topology/alexander.js';
import {findCrossings, FRONT, linkingNumbers} from '../topology/crossings.js';
import {jonesPolynomial} from '../topology/jones.js';
import {buildKnot} from './catalog.js';
import {ENCYCLOPEDIA} from './encyclopedia.js';
import {TORUS_KNOTS} from './torus-knots.js';

/** Todos los nudos que se dibujan con hasta estos cruces están en la tabla. */
export const COMPLETE_CROSSINGS = 10;
/** Hasta acá se comprobó que solo el círculo tiene polinomio de Jones 1 (Tuzun y Sikora). */
const TRIVIAL_CROSSINGS = 22;

/**
 * Lo que se sabe de una pieza de un dibujo: las cuerdas que se cruzan entre sí, directa o indirectamente.
 * @typedef {Object} Identity
 * @property {number} components
 * @property {import('./encyclopedia.js').EncyclopediaEntry[]} entries — vacía: ninguno coincide; más de uno: atados uno
 *   a continuación del otro
 * @property {import('./encyclopedia.js').EncyclopediaEntry[][]} others — otras respuestas posibles, con los mismos
 *   polinomios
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
        const key = keyOf({components}, own);
        // En un dibujo de pocos cruces no puede estar uno que necesita más
        const known = table().get(key) ?? torusLinks(components.length).get(key) ?? [];
        const [entries = [], ...others] = known.filter((found) => (
            own.length > COMPLETE_CROSSINGS || crossingSum(found) <= own.length));
        const isKnot = components.length === 1, trivial = isKnot && entries[0]?.crossings === 0;
        return {
            components: components.length, entries, others,
            unlinked: !isKnot && key === keyOf({components}, []),
            certain: isKnot && others.length === 0 && own.length <= (trivial ? TRIVIAL_CROSSINGS : COMPLETE_CROSSINGS),
        };
    });
}

/**
 * Los nudos de la tabla y sus sumas, por sus polinomios. Se arma la primera vez que hace falta. Cada respuesta es una
 * lista: más de uno, si están atados uno a continuación del otro.
 * @type {Map<string, import('./encyclopedia.js').EncyclopediaEntry[][]>|null}
 */
let cachedTable = null;

/** @returns {Map<string, import('./encyclopedia.js').EncyclopediaEntry[][]>} */
export function table() {
    if (cachedTable) return cachedTable;
    const found = new Map(), keep = (key, entries) => {
        const same = found.get(key);
        if (same) same.push(entries);
        else found.set(key, [entries]);
    };
    const knots = [];
    for (const entry of ENCYCLOPEDIA) {
        const {knot, crossings} = diagramOf(entry), jones = jonesPolynomial(knot, crossings);
        if (entry.components > 1) {
            keep(linkKey(linkingNumbers(crossings, entry.components), jones), [entry]);
            continue;
        }
        const alexander = alexanderOf(knot, crossings);
        keep(knotKey(alexander, jones), [entry]);
        if (entry.crossings > 0) knots.push({entry, alexander, jones});
    }
    // Los polinomios de una suma son el producto
    const addSums = (sum, first) => {
        for (let k = first; k < knots.length; k++) {
            const {entry, alexander, jones} = knots[k], entries = [...sum.entries, entry];
            if (crossingSum(entries) > COMPLETE_CROSSINGS) break;
            const product = normalize(multiply(sum.alexander, alexander));
            const versions = new Map([jones, mirror(jones)].map((side) => {
                const both = {
                    lowest: sum.jones.lowest + side.lowest,
                    coefficients: multiply(sum.jones.coefficients, side.coefficients),
                };
                return [knotKey(product, both), both];
            }));
            for (const [key, both] of versions) {
                if (!found.get(key)?.some((known) => sameKnots(known, entries))) keep(key, entries);
                addSums({entries, alexander: product, jones: both}, k);
            }
        }
    };
    knots.forEach(({entry, alexander, jones}, k) => addSums({entries: [entry], alexander, jones}, k));
    return cachedTable = found;
}

/** Por cantidad de cuerdas: ver torusLinks(). @type {Map<number, ReturnType<typeof table>>} */
const cachedTorusLinks = new Map();

/**
 * Los enlaces tóricos con esa cantidad de cuerdas, por sus polinomios, como en table(). Van aparte porque llevan muchos
 * cruces: se arman recién si hacen falta, y solo los que podrían ser.
 * @param {number} count — de cuerdas; con 1 no hay ninguno
 * @returns {ReturnType<typeof table>}
 */
function torusLinks(count) {
    if (!cachedTorusLinks.has(count)) {
        const links = TORUS_KNOTS.filter(({components}) => components === count && count > 1);
        cachedTorusLinks.set(count, new Map(links.map((entry) => {
            const {knot, crossings} = diagramOf(entry);
            return [keyOf(knot, crossings), [[entry]]];
        })));
    }
    return cachedTorusLinks.get(count);
}

/**
 * Un diagrama de uno de la tabla: de su código, si lo tiene, que es más rápido que armar la curva.
 * @param {import('./encyclopedia.js').EncyclopediaEntry} entry
 * @returns {{knot: {components: Object[]}, crossings: import('../topology/crossings.js').Crossing[]}}
 */
function diagramOf(entry) {
    if (entry.crossingList) {
        const {components, crossings} = entry.crossingList();
        return {knot: {components}, crossings};
    }
    const knot = buildKnot(entry);
    return {knot, crossings: findCrossings(knot, FRONT)};
}

/**
 * Los cruces que hacen falta para dibujarlos juntos.
 * @param {import('./encyclopedia.js').EncyclopediaEntry[]} entries
 */
const crossingSum = (entries) => entries.reduce((sum, {crossings}) => sum + crossings, 0);

/**
 * @param {import('./encyclopedia.js').EncyclopediaEntry[]} a
 * @param {import('./encyclopedia.js').EncyclopediaEntry[]} b
 */
const sameKnots = (a, b) => a.length === b.length && a.every((entry, k) => entry === b[k]);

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
