/** writhe.js — Cuánto se enrosca la cuerda sobre sí misma, y cómo se reparte con lo que se tuerce una cinta. */

import {seenAreas} from './average-crossings.js';

const TURN = 2 * Math.PI;
/** Coseno de lo más que puede girar un lado de un cuadro al otro: 60°. */
const LEAST_COSINE = 0.5;

/**
 * De cada cuerda, la suma de los signos de los cruces consigo misma, promediada entre todas las direcciones. Da exacta,
 * como averageCrossings().
 * @param {import('../knots/knot.js').Knot} knot
 * @returns {number[]}
 */
export function writhes(knot) {
    return knot.components.map(({start, count}) => seenAreas(knot, start, start + count).signed / TURN);
}

/**
 * Cuánto cambió el enroscamiento de cada cuerda desde que sus vértices estaban en otro lado (Fuller): el área que
 * barrió en la esfera la dirección de sus lados, en vueltas. Da exacto, y no mira pares de lados.
 *
 * Donde la cuerda se atravesó, al enroscamiento verdadero se le suman o restan 2 de golpe. Acá no aparecen.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {Float64Array} before — xyz de cada vértice
 * @returns {number[]|null} null si algún lado giró demasiado para saber por dónde fue
 */
export function writheChanges({positions, next, components}, before) {
    const from = directions(before, next), to = directions(positions, next);
    for (let a = 0; a < from.length; a += 3) {
        if (from[a] * to[a] + from[a + 1] * to[a + 1] + from[a + 2] * to[a + 2] < LEAST_COSINE) return null;
    }
    return components.map(({start, count}) => {
        let area = 0;
        for (let i = start; i < start + count; i++) {
            const a = 3 * i, b = 3 * next[i];
            area += triangle(from, a, to, b, from, b) + triangle(from, a, to, a, to, b);
        }
        return area / TURN;
    });
}

/**
 * Hacia dónde va cada lado.
 * @param {Float64Array} p — xyz de cada vértice
 * @param {Int32Array} next
 */
function directions(p, next) {
    const out = new Float64Array(p.length);
    for (let i = 0; i < next.length; i++) {
        const a = 3 * i, b = 3 * next[i], x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2];
        const length = Math.sqrt(x * x + y * y + z * z) || 1;
        out[a] = x / length;
        out[a + 1] = y / length;
        out[a + 2] = z / length;
    }
    return out;
}

/**
 * Área con signo de un triángulo de la esfera (Van Oosterom y Strackee). Cada punta: un array y dónde empieza su xyz.
 * @param {Float64Array} p
 * @param {number} a
 * @param {Float64Array} q
 * @param {number} b
 * @param {Float64Array} r
 * @param {number} c
 */
function triangle(p, a, q, b, r, c) {
    const ax = p[a], ay = p[a + 1], az = p[a + 2], bx = q[b], by = q[b + 1], bz = q[b + 2];
    const cx = r[c], cy = r[c + 1], cz = r[c + 2];
    const volume = ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    return 2 * Math.atan2(volume, 1 + ax * bx + ay * by + az * bz + bx * cx + by * cy + bz * cz
        + cx * ax + cy * ay + cz * az);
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
 * @param {number[]} coils — el enroscamiento de cada cuerda: writhes()
 * @param {number} halfTurns — en cada cuerda
 * @param {number[]} twists — por cuerda, sin los medios giros, en radianes: RibbonMesh.twists
 * @returns {TwistSplit}
 */
export function splitTwist(coils, halfTurns, twists) {
    const add = (values) => values.reduce((total, value) => total + value, 0);
    const sum = add(coils.map((coil, c) => Math.round(coil + twists[c] / TURN) + halfTurns / 2));
    const writhe = add(coils);
    return {writhe, twist: sum - writhe, sum};
}
