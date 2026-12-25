/**
 * torus-knots.js — Los nudos y enlaces tóricos: los que se pueden apoyar en un toro sin que la cuerda se cruce.
 *
 * T(p, q) da p vueltas alrededor del eje y q por el tubo. Con p ≤ q se dibuja con q · (p − 1) cruces, y no hay manera
 * de usar menos (Murasugi). Todos son primos. Es un nudo si p y q no tienen divisores en común; si no, el máximo común
 * divisor es la cantidad de cuerdas.
 */

import {BASE_VERTICES, VERTICES_PER_CROSSING} from './encyclopedia.js';
import {gcd, torus} from './generators.js';

/** Hasta cuántos cruces se listan. Más cuerda no se relaja a buen ritmo. */
const MOST_CROSSINGS = 60;
/**
 * Radio del tubo del toro, que con muchas vueltas es más fino: las vecinas quedan separadas y el diagrama no tiene
 * cruces de más. El otro radio es 2 (generators.js).
 */
const TUBE = 0.9, TUBE_TIMES_TURNS = 14;
/** Los que también están en las tablas de nudos y enlaces, por su símbolo en ellas. */
const SAME = Object.freeze({
    '2-2': '2²₁', '2-3': '3₁', '2-4': '4²₁', '2-5': '5₁', '2-6': '6²₁', '2-7': '7₁', '2-8': '8²₁', '2-9': '9₁',
    '3-3': '6³₃', '3-4': '8₁₉', '3-5': '10₁₂₄',
});

/**
 * Lo mismo que una EncyclopediaEntry, y además:
 * @typedef {import('./encyclopedia.js').EncyclopediaEntry & {torus: number[], same: string|null}} TorusEntry
 *   `torus`: p y q; `same`: su símbolo en las tablas, si está
 */

/** @type {readonly TorusEntry[]} — por p y por q */
export const TORUS_KNOTS = Object.freeze(Array.from({length: MOST_CROSSINGS}, (_, k) => k + 2).flatMap((p) => (
    Array.from({length: Math.max(0, Math.floor(MOST_CROSSINGS / (p - 1)) - p + 1)}, (_, k) => createEntry(p, p + k)))));

/**
 * @param {number} p — la menor
 * @param {number} q
 * @returns {TorusEntry}
 */
function createEntry(p, q) {
    const crossings = q * (p - 1), minor = Math.min(TUBE, TUBE_TIMES_TURNS / q);
    return Object.freeze({
        id: `torus-${p}-${q}`,
        symbol: `T(${p}, ${q})`,
        notation: '',
        crossings,
        components: gcd(p, q),
        order: q,
        primes: 1,
        bridges: p,
        vertices: BASE_VERTICES + VERTICES_PER_CROSSING * crossings,
        curves: () => torus(p, q, {minor}),
        crossingList: null,
        round: true,
        chiral: false,
        known: null,
        torus: [p, q],
        same: SAME[`${p}-${q}`] ?? null,
    });
}
