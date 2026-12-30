/**
 * chinese-weave.js — El tejido de los nudos chinos: el trébol de cuatro hojas y el Pan Chang.
 *
 * Son calles paradas y acostadas. Por cada una la cuerda va por arriba, se dobla en la punta y vuelve por abajo. Donde
 * se cruzan dos calles, una pasa entera entre la ida y la vuelta de la otra, y en el cruce de al lado es al revés: así
 * se atan, pasando un lazo por adentro de otro. Entre calle y calle queda una oreja.
 */

import {closedCurve} from '../geometry/curves.js';

/** Medidas en lados, para una cuerda de radio 1. Entre dos calles. */
const LANE = 4.8;
/** Lo que sube o baja una hebra al cruzar a otra de su misma capa, y la altura de cada capa. */
const WAVE = 1.15, LAYER = 2.35;
/** La punta de una calle dobla en medio círculo: a cuánto de la última que cruza, y su radio. */
const FOLD = 0.5 * LANE, FOLD_RADIUS = 1.9;
/** Los puntos de ese medio círculo, desde arriba, en ángulo. */
const FOLD_ANGLES = Object.freeze([2, 1, 0, -1, -2].map((k) => k * Math.PI / 4));
/** Desde la última calle: por dónde salen las orejas, y hasta dónde llegan, en las esquinas y en los lados. */
const EAR_START = 1.3 * LANE, SIDE_EAR = 1.9 * LANE;
/** Una oreja de esquina termina en redondo: cuánto se corta la esquina, y cuánto se mete la punta. */
const ROUND = 0.32, BLUNT = 0.07;

/** @typedef {import('../geometry/curves.js').Point} Point */

/**
 * Una calle.
 * @typedef {Object} Lane
 * @property {boolean} upright — parada; si no, acostada
 * @property {number} index — desde la izquierda, o desde arriba; empieza en 0
 * @property {number} open — de qué lado salen las orejas: 1, arriba o a la derecha; −1, abajo o a la izquierda
 */

/**
 * La cuerda, cerrada. Empieza en la punta de la oreja de abajo a la derecha.
 * @param {number} count — calles por lado, par: con 2 es el trébol de cuatro hojas
 * @param {number} petal — hasta dónde llegan las orejas de las esquinas, en calles
 * @returns {Point[]}
 */
export function chineseWeave(count, petal) {
    const edge = (count - 1) / 2 * LANE, placeOf = (index) => index * LANE - edge;
    const every = Array.from({length: count}, (_, k) => k), first = every.filter((k) => k % 2 === 0);
    const second = every.filter((k) => k % 2 === 1).reverse();
    // En el orden en que se recorren
    const lanes = [
        ...second.map((index) => ({upright: false, index, open: 1})),
        ...second.map((index) => ({upright: true, index, open: 1})),
        ...first.map((index) => ({upright: false, index, open: -1})),
        ...first.map((index) => ({upright: true, index, open: -1})),
    ];
    /**
     * Un punto de una calle.
     * @param {Lane} lane
     * @param {number} along — a lo largo, desde el centro
     * @param {number} z
     * @returns {Point}
     */
    const on = ({upright, index}, along, z) => (upright ? [placeOf(index), along, z] : [along, -placeOf(index), z]);
    const points = lanes.flatMap((lane, k) => {
        const {upright, index, open} = lane, next = lanes[(k + 1) % lanes.length], isCorner = upright !== next.upright;
        // Las calles que cruza, desde el lado abierto
        const crossed = every.map((other) => ({other, along: upright ? -placeOf(other) : placeOf(other)}))
            .sort((a, b) => open * (b.along - a.along));
        const pass = (layer) => crossed.map(({other, along}) => {
            // La que encierra a la otra va por afuera en las dos capas
            const outside = ((index + other) % 2 === 0) === upright;
            return on(lane, along, layer * (LAYER + (outside ? WAVE : -WAVE)));
        });
        const fold = -open * (edge + FOLD), reach = edge + (isCorner ? petal * LANE : SIDE_EAR);
        const from = on(lane, open * (edge + EAR_START), -LAYER / 2);
        const to = on(next, next.open * (edge + EAR_START), LAYER / 2);
        /** Cerca de la esquina de una oreja: cuánto sale según esta calle y según la que sigue. */
        const corner = (own, other) => {
            const [a, b] = [open * reach * own, next.open * reach * other];
            return upright ? [b, a, 0] : [a, b, 0];
        };
        const tip = isCorner ? [corner(1, 1 - ROUND), corner(1 - BLUNT, 1 - BLUNT), corner(1 - ROUND, 1)]
            : [on({...lane, index: (index + next.index) / 2}, open * reach, 0)];
        return [
            ...pass(1),
            ...FOLD_ANGLES.map((angle) => (
                on(lane, fold - open * FOLD_RADIUS * Math.cos(angle), FOLD_RADIUS * Math.sin(angle)))),
            ...pass(-1).reverse(), from, ...tip, to,
        ];
    });
    // De la última oreja, desde la punta, lo que sigue va al comienzo: la punta redondeada y la entrada a la calle
    return closedCurve([...points.slice(-3), ...points.slice(0, -3)]);
}
