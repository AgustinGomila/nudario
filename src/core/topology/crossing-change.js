/**
 * crossing-change.js — Cambia un cruce: la hebra de arriba pasa abajo, atravesando a la otra.
 *
 * Con unir las hebras (crossing-join.js), es lo único que hace la app que puede cambiar el nudo. Los vértices se mueven
 * solo en la dirección en que se mira, así que el dibujo queda igual: alcanza con volver a buscar sus cruces para saber
 * que cambió ese y ningún otro.
 */

import {segmentDistance} from '../geometry/segments.js';
import {unit} from '../geometry/vectors.js';
import {findCrossings} from './crossings.js';

/** Distancia entre las hebras, en lados: en el cruce cambiado, y la que se cuida en los demás si ya la tenían. */
const NEW_GAP = 1.2, KEPT_GAP = 0.8;
/** Lo menos que puede quedar entre dos lados cualesquiera, por intento: primero con lugar de sobra. */
export const SAFE_DISTANCES = Object.freeze([0.3, 0.12, 0.04]);
/** Vueltas para repartir el movimiento a lo largo de la cuerda, por intento, y las del final, sin emparejar. */
const ROUNDS = Object.freeze([60, 20, 200, 6, 600]), LAST_ROUNDS = 60;

/**
 * @param {import('../knots/knot.js').Knot} knot — no se modifica
 * @param {number[]} direction — hacia el observador
 * @param {import('./crossings.js').Crossing} crossing — de findCrossings() en esa dirección
 * @returns {Float64Array|null} las posiciones nuevas; null si no hay lugar para que pase
 */
export function changeCrossing(knot, direction, crossing) {
    const toward = unit(direction), before = findCrossings(knot, direction);
    const chosen = before.findIndex(({over, under}) => over === crossing.over && under === crossing.under);
    if (chosen < 0) return null;
    const tried = ROUNDS.map((rounds) => {
        const shifts = shiftsFor(knot, toward, before, chosen, rounds, NEW_GAP);
        const positions = knot.positions.map((v, k) => v + shifts[Math.floor(k / 3)] * toward[k % 3]);
        const changed = {...knot, positions};
        return {positions, room: onlyFlips(before, findCrossings(changed, direction), chosen) ? roomOf(changed) : 0};
    });
    for (const safe of SAFE_DISTANCES) {
        const found = tried.find(({room}) => room >= safe);
        if (found) return found.positions;
    }
    return null;
}

/**
 * Cuánto se mueve cada vértice hacia el observador: lo necesario para que las hebras de un cruce queden a la altura
 * pedida y los demás no se den vuelta, repartido entre los vecinos para no estirar la cuerda en un solo lugar.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {number[]} toward — unitario, hacia el observador
 * @param {import('./crossings.js').Crossing[]} crossings
 * @param {number} chosen — índice del que cambia
 * @param {number} rounds — con más, más reparto
 * @param {number} wanted — cuánto más alta queda, por lo menos, la que iba por abajo; negativo: sigue abajo
 */
export function shiftsFor({positions: p, vertexCount, next, previous}, toward, crossings, chosen, rounds, wanted) {
    let shifts = new Float64Array(vertexCount);
    const height = (i) => toward[0] * p[3 * i] + toward[1] * p[3 * i + 1] + toward[2] * p[3 * i + 2];
    const place = (at) => {
        const i = Math.floor(at), t = at - i;
        return {i, j: next[i], t, height: (1 - t) * height(i) + t * height(next[i])};
    };
    const rules = crossings.map(({over, under}, k) => {
        const [high, low] = (k === chosen ? [under, over] : [over, under]).map(place), gap = high.height - low.height;
        return {high, low, missing: (k === chosen ? wanted : Math.min(gap, KEPT_GAP)) - gap};
    });
    const shiftAt = ({i, j, t}) => (1 - t) * shifts[i] + t * shifts[j];
    const push = ({i, j, t}, amount) => {
        const share = amount / ((1 - t) ** 2 + t ** 2);
        shifts[i] += (1 - t) * share;
        shifts[j] += t * share;
    };
    for (let round = 0; round < rounds + LAST_ROUNDS; round++) {
        if (round < rounds) shifts = shifts.map((v, i) => (2 * v + shifts[previous[i]] + shifts[next[i]]) / 4);
        for (const {high, low, missing} of rules) {
            const lack = missing - (shiftAt(high) - shiftAt(low));
            if (lack <= 0) continue;
            push(high, lack / 2);
            push(low, -lack / 2);
        }
    }
    return shifts;
}

/**
 * Si entre dos vistas con el mismo dibujo solo se dio vuelta un cruce.
 * @param {import('./crossings.js').Crossing[]} before
 * @param {import('./crossings.js').Crossing[]} after
 * @param {number} chosen — su índice
 */
function onlyFlips(before, after, chosen) {
    const sides = ({over, under}) => [Math.floor(over), Math.floor(under)];
    return before.length === after.length && before.every((was, k) => {
        const [over, under] = sides(was), [isOver, isUnder] = sides(after[k]);
        return k === chosen ? isOver === under && isUnder === over : isOver === over && isUnder === under;
    });
}

/** La menor distancia entre dos lados no vecinos. @param {import('../knots/knot.js').Knot} knot */
export function roomOf({positions, vertexCount, next}) {
    let room = Infinity;
    for (let i = 0; i < vertexCount; i++) {
        for (let j = i + 1; j < vertexCount; j++) {
            if (j === next[i] || next[j] === i) continue;
            room = Math.min(room, segmentDistance(positions, i, next[i], j, next[j]));
        }
    }
    return room;
}
