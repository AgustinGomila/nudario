/** writhe.js — Cuánto se enrosca la cuerda sobre sí misma, y cómo se reparte con lo que se tuerce una cinta. */

import {seenArea} from './average-crossings.js';

const TURN = 2 * Math.PI;

/**
 * De cada cuerda, la suma de los signos de los cruces consigo misma, promediada entre todas las direcciones. Da exacta,
 * como averageCrossings().
 * @param {import('../knots/knot.js').Knot} knot
 * @returns {number[]}
 */
export function writhes({positions: p, next, components}) {
    return components.map(({start, count}) => {
        let total = 0;
        for (let i = start; i < start + count; i++) {
            for (let j = i + 1; j < start + count; j++) {
                if (next[i] !== j && next[j] !== i) total += seenArea(p, 3 * i, 3 * next[i], 3 * j, 3 * next[j]);
            }
        }
        return total / TURN;
    });
}

/**
 * Todo en vueltas, sumando las cuerdas.
 * @typedef {Object} TwistSplit
 * @property {number} writhe — lo que se enrosca la cuerda
 * @property {number} twist — lo que se tuerce la cinta alrededor de ella
 * @property {number} sum — entera, o con media vuelta; no cambia si la cinta no se corta
 */

/**
 * Enlace = torsión + enroscamiento (Călugăreanu–White).
 *
 * La torsión se mide sobre la curva suavizada y el enroscamiento sobre los lados rectos: sumados se apartan unas
 * centésimas del valor justo; con la cuerda muy doblada, más. Como ese valor se sabe, se lo toma, y la torsión es lo
 * que falta para llegar.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {number} halfTurns — en cada cuerda
 * @param {number[]} twists — por cuerda, sin los medios giros, en radianes: RibbonMesh.twists
 * @returns {TwistSplit}
 */
export function splitTwist(knot, halfTurns, twists) {
    const coils = writhes(knot), add = (values) => values.reduce((total, value) => total + value, 0);
    const sum = add(coils.map((coil, c) => Math.round(coil + twists[c] / TURN) + halfTurns / 2));
    const writhe = add(coils);
    return {writhe, twist: sum - writhe, sum};
}
