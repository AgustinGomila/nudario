/**
 * unlinks.js — Los enlaces triviales: círculos sueltos, sin ningún cruce.
 *
 * No están en `ENCYCLOPEDIA`, que es de primos y el círculo: `identify.js` ya reconoce las cuerdas sueltas por su
 * cuenta.
 */

import {BASE_VERTICES} from './encyclopedia.js';
import {subscript, superscript} from './digits.js';

/** De cuántas cuerdas. */
const FEWEST = 2, MOST = 5;
/** Vértices que se suman por cada círculo después del primero: así no quedan más toscos cuantos más hay. */
const VERTICES_PER_CIRCLE = 40;
/** Distancia entre dos círculos vecinos, y puntos de cada uno. Su radio es 1. */
const SPACING = 2.8, POINTS = 48;

/** @type {readonly import('./encyclopedia.js').EncyclopediaEntry[]} — por cantidad de cuerdas */
export const UNLINKS = Object.freeze(Array.from({length: MOST - FEWEST + 1}, (_, k) => createEntry(FEWEST + k)));

/**
 * @param {number} count — de cuerdas
 * @returns {import('./encyclopedia.js').EncyclopediaEntry}
 */
function createEntry(count) {
    return Object.freeze({
        id: `link-0-${count}-1`, symbol: `0${superscript(count)}${subscript(1)}`, notation: '', crossings: 0,
        components: count, order: 1, primes: 0, bridges: count, pieces: count,
        vertices: BASE_VERTICES + VERTICES_PER_CIRCLE * (count - 1), curves: () => circles(count),
        crossingList: null, round: true, chiral: false, known: null,
    });
}

/**
 * Los círculos en ronda, todos en el mismo plano.
 * @param {number} count
 * @returns {import('../geometry/curves.js').Point[][]}
 */
function circles(count) {
    const reach = SPACING / (2 * Math.sin(Math.PI / count));
    return Array.from({length: count}, (_, c) => {
        const place = 2 * Math.PI * c / count, x = reach * Math.cos(place), y = reach * Math.sin(place);
        return Array.from({length: POINTS}, (__, k) => {
            const angle = 2 * Math.PI * k / POINTS;
            return [x + Math.cos(angle), y + Math.sin(angle), 0];
        });
    });
}
