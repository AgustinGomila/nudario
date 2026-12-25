/**
 * crossing-join.js — Abre un cruce: las dos hebras se cortan ahí, y cada punta se une con una de la otra hebra.
 *
 * Hay dos maneras, y se distinguen por hacia dónde dobla la hebra de arriba al llegar: es la misma mano en cualquier
 * sentido en que se la recorra. Según cómo sigan las cuerdas, una se parte en dos, dos pasan a ser una, o un tramo
 * queda recorrido al revés. Primero las hebras se acercan en la dirección en que se mira, sin tocar a las demás: el
 * dibujo que queda es el de antes sin ese cruce, y se lo comprueba.
 */

import {unit} from '../geometry/vectors.js';
import {Knot, MIN_VERTICES} from '../knots/knot.js';
import {roomOf, SAFE_DISTANCES, shiftsFor} from './crossing-change.js';
import {findCrossings, viewBasis} from './crossings.js';

/** Hacia dónde dobla la hebra de arriba, vista desde el observador. @enum {string} */
export const Turn = Object.freeze({LEFT: 'left', RIGHT: 'right'});

/** A cuánta altura una de la otra quedan las hebras antes de unirse, en lados. */
const JOIN_GAP = 0.6;
/** Vueltas para repartir ese movimiento a lo largo de la cuerda, por intento. */
const ROUNDS = Object.freeze([60, 20, 200, 6]);
/** Cuánto se apartan las dos uniones del lugar del cruce, en lados, por intento, y la parte que siguen sus vecinos. */
const SPREADS = Object.freeze([0.5, 0.25, 0]), FOLLOWING = 0.5;
/** Con menos vértices que estos no hay ni un triángulo. */
const FEWEST = 3;

/**
 * Cómo unir las hebras.
 * @typedef {Object} Join
 * @property {Knot} knot — el de antes; si hizo falta, con más vértices sobre los lados que se cortan
 * @property {(vertex: number) => number} placeOf — cuál es ahí un vértice de antes
 * @property {Float64Array} positions — dónde queda cada uno de sus vértices justo antes de unirse
 * @property {number[][]} ropes — por cuerda nueva, esos vértices, en orden
 */

/**
 * @param {import('../knots/knot.js').Knot} knot — no se modifica
 * @param {number[]} direction — hacia el observador
 * @param {import('./crossings.js').Crossing} crossing — de findCrossings() en esa dirección
 * @param {string} turn — Turn
 * @returns {Join|null} null si no hay lugar
 */
export function joinCrossing(knot, direction, crossing, turn) {
    const crossings = findCrossings(knot, direction);
    const chosen = crossings.findIndex(({over, under}) => over === crossing.over && under === crossing.under);
    if (chosen < 0) return null;
    const sides = [crossing.over, crossing.under].map(Math.floor);
    const whole = {knot, placeOf: (/** @type {number} */ vertex) => vertex, sides};
    for (const {knot: tried, placeOf, sides: [high, low]} of [whole, divided(knot, crossings, chosen)]) {
        const before = findCrossings(tried, direction);
        // Los vértices nuevos están sobre los lados: los cruces son los mismos, quizás en otro orden
        const at = before.findIndex(({over, under}) => Math.floor(over) === high && Math.floor(under) === low);
        const found = at >= 0 && before.length === crossings.length && joinAt(tried, direction, before, at, turn);
        if (found) return {knot: tried, placeOf, ...found};
    }
    return null;
}

/**
 * @param {import('../knots/knot.js').Knot} knot
 * @param {number[]} direction — hacia el observador
 * @param {import('./crossings.js').Crossing[]} before — los de esa dirección
 * @param {number} chosen — índice del que se abre
 * @param {string} turn — Turn
 * @returns {Pick<Join, 'positions'|'ropes'>|null}
 */
function joinAt(knot, direction, before, chosen, turn) {
    const toward = unit(direction);
    const pairs = pairsOf(knot, before[chosen], turn), ropes = trace(knot, pairs);
    if (ropes.some(({length}) => length < FEWEST)) return null;
    const expected = drawingOf(knot, before.toSpliced(chosen, 1));
    let best = null;
    for (const rounds of ROUNDS) {
        const shifts = shiftsFor(knot, toward, before, chosen, rounds, -JOIN_GAP);
        const near = knot.positions.map((v, k) => v + shifts[Math.floor(k / 3)] * toward[k % 3]);
        for (const spread of SPREADS) {
            const positions = near.slice();
            spreadApart(knot, positions, direction, pairs, spread);
            const joined = link(positions, ropes);
            const drawing = drawingOf(joined, findCrossings(joined, direction), ropes.flat());
            const room = drawing === expected ? roomOf(joined) : 0;
            if (room >= SAFE_DISTANCES[0]) return {positions, ropes};
            if (room > (best?.room ?? 0)) best = {positions, room};
        }
    }
    return best && best.room >= SAFE_DISTANCES.at(-1) ? {positions: best.positions, ropes} : null;
}

/**
 * El mismo nudo con dos vértices más en cada uno de los lados que se cruzan, a los costados del cruce: lo que se corta
 * es el tramo entre los dos, y ahí no hay otro cruce.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {import('./crossings.js').Crossing[]} crossings
 * @param {number} chosen
 * @returns {Pick<Join, 'knot'|'placeOf'> & {sides: number[]}} `sides`: los tramos que se cortan, primero el de arriba
 */
function divided({positions: p, components, next}, crossings, chosen) {
    const places = crossings.flatMap(({over, under}) => [over, under]);
    const {over, under} = crossings[chosen], added = new Map([over, under].map((at) => {
        const i = Math.floor(at), t = at - i;
        const gaps = places.filter((other) => other !== at && Math.floor(other) === i)
            .map((other) => Math.abs(other - at));
        const reach = Math.min(t, 1 - t, ...gaps) / 2;
        return [i, [t - reach, t + reach]];
    }));
    const placeOf = (vertex) => vertex + 2 * [...added.keys()].filter((i) => i < vertex).length;
    const curves = components.map(({start, count}) => Array.from({length: count}, (_, k) => start + k).flatMap((i) => (
        [0, ...added.get(i) ?? []].map((t) => [0, 1, 2].map((c) => (
            p[3 * i + c] + t * (p[3 * next[i] + c] - p[3 * i + c])))))));
    return {knot: knotOf(curves), placeOf, sides: [over, under].map((at) => placeOf(Math.floor(at)) + 1)};
}

/**
 * El nudo con las hebras unidas. Una cuerda que quedó muy corta lleva más vértices, sobre los mismos lados.
 * @param {Float64Array} positions — las de Join, o giradas
 * @param {number[][]} ropes — de Join
 * @returns {{knot: Knot, placeOf: Map<number, number>}} `placeOf`: qué vértice es ahora cada uno de los de antes
 */
export function joinedKnot(positions, ropes) {
    const curves = [], placeOf = new Map();
    let first = 0;
    for (const rope of ropes) {
        const parts = Math.ceil(MIN_VERTICES / rope.length);
        const curve = rope.flatMap((vertex, k) => {
            const following = rope[(k + 1) % rope.length];
            placeOf.set(vertex, first + parts * k);
            return Array.from({length: parts}, (_, part) => [0, 1, 2].map((c) => {
                const from = positions[3 * vertex + c];
                return from + part / parts * (positions[3 * following + c] - from);
            }));
        });
        curves.push(curve);
        first += curve.length;
    }
    return {knot: knotOf(curves), placeOf};
}

/**
 * Las puntas que se unen: la hebra de arriba va de `i` a `i2`, y la de abajo, de `j` a `j2`.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {import('./crossings.js').Crossing} crossing
 * @param {string} turn — Turn
 * @returns {number[][]} dos pares de vértices; el primero tiene a `i`
 */
function pairsOf({next}, {over, under, sign}, turn) {
    const i = Math.floor(over), j = Math.floor(under), i2 = next[i], j2 = next[j];
    // En un cruce + la de abajo pasa de derecha a izquierda: a la izquierda está su punta de adelante
    return (sign > 0) === (turn === Turn.LEFT) ? [[i, j2], [i2, j]] : [[i, j], [i2, j2]];
}

/**
 * Recorre las cuerdas con las puntas ya unidas.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {number[][]} pairs — de pairsOf()
 * @returns {number[][]} sus vértices; las que no cambian quedan igual, y todas en el orden en que estaban
 */
function trace({components, next, previous}, pairs) {
    const [[a, x], [b, y]] = pairs, ends = new Map([[a, x], [x, a], [b, y], [y, b]]);
    // De los dos vecinos de una punta, el que se cortó es la otra punta de su hebra
    const cut = new Map([[a, b], [b, a], [x, y], [y, x]]);
    const neighbors = (v) => [next[v], previous[v]].map((w) => (cut.get(v) === w ? ends.get(v) : w));
    const seen = new Set(), ropes = [];
    for (const {start, count} of components) {
        for (let from = start; from < start + count; from++) {
            if (seen.has(from)) continue;
            const rope = [];
            for (let v = from; v !== undefined;) {
                seen.add(v);
                rope.push(v);
                v = neighbors(v).find((w) => !seen.has(w));
            }
            ropes.push(rope);
        }
    }
    return ropes;
}

/**
 * Aparta las dos uniones del lugar del cruce, cada una hacia su lado.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {Float64Array} positions — se modifican
 * @param {number[]} direction — hacia el observador
 * @param {number[][]} pairs — de pairsOf()
 * @param {number} distance — en lados
 */
function spreadApart({next, previous}, positions, direction, [[i, x], [i2, y]], distance) {
    if (distance === 0) return;
    const {right, up} = viewBasis(direction), p = positions;
    /** Hacia dónde sale una punta desde el cruce, en el plano. */
    const away = (from, to) => {
        const side = [0, 1, 2].map((c) => p[3 * to + c] - p[3 * from + c]);
        const [u, v] = [right, up].map((axis) => axis.reduce((sum, a, c) => sum + a * side[c], 0));
        const length = Math.hypot(u, v);
        return [u / length, v / length];
    };
    const [a, b] = [away(i2, i), away(y, x)], [u, v] = [a[0] + b[0], a[1] + b[1]], length = Math.hypot(u, v);
    if (!(length > 0)) return;
    const push = [0, 1, 2].map((c) => distance * (u * right[c] + v * up[c]) / length);
    const cut = [i, x, i2, y], amounts = new Map();
    cut.forEach((vertex, k) => {
        const amount = k < 2 ? 1 : -1;
        amounts.set(vertex, amount);
        for (const near of [next[vertex], previous[vertex]]) {
            if (!cut.includes(near) && !amounts.has(near)) amounts.set(near, FOLLOWING * amount);
        }
    });
    for (const [vertex, amount] of amounts) for (let c = 0; c < 3; c++) p[3 * vertex + c] += amount * push[c];
}

/** @param {Float64Array} positions @param {number[][]} ropes — de Join */
const link = (positions, ropes) => knotOf(ropes.map((rope) => (
    rope.map((vertex) => positions.subarray(3 * vertex, 3 * vertex + 3)))));

/** @param {ArrayLike<number>[][]} curves — los vértices de cada cuerda, tal como quedan */
function knotOf(curves) {
    const components = [];
    let start = 0;
    for (const {length: count} of curves) {
        components.push({start, count});
        start += count;
    }
    return new Knot(Float64Array.from(curves.flat().flatMap((point) => [...point])), components);
}

/**
 * Qué lados se cruzan, y cuál va arriba: iguales, es el mismo dibujo.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {import('./crossings.js').Crossing[]} crossings
 * @param {number[]} [names] — cómo llamar a cada vértice; si falta, por su número
 */
function drawingOf({next}, crossings, names) {
    const side = (at) => {
        const i = Math.floor(at);
        return [i, next[i]].map((v) => names?.[v] ?? v).sort((a, b) => a - b).join('-');
    };
    return crossings.map(({over, under}) => `${side(over)}/${side(under)}`).sort().join();
}
