/** diagram-strokes.js — Los arcos de un diagrama como segmentos para dibujar. Sin WebGL. */

import {smoothPoint, wrap} from '../core/geometry/curves.js';
import {planeAxes} from '../core/geometry/vectors.js';
import {floatsOf} from './vertex-layout.js';

/** Segmentos por lado. */
const SUBDIVISIONS = 3;

/** Cada segmento: (u, v) de cada punta; avance 0..1 sobre la curva e índice de color. En floats por atributo. */
export const STROKE_LAYOUT = Object.freeze([4, 2]);
export const STROKE_FLOATS = floatsOf(STROKE_LAYOUT);
/** Margen para reconocer un múltiplo de 1 / SUBDIVISIONS a pesar del redondeo. */
const ROUNDING = 1e-6;

/**
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {import('../core/topology/diagram.js').Arc[]} arcs
 * @param {number} axis — el que se aplasta; u y v son los dos siguientes, en orden cíclico
 * @param {number[]|null} [coloring] — color de cada arco; sin él, el de su componente
 * @returns {Float32Array}
 */
export function diagramStrokes(knot, arcs, axis, coloring = null) {
    const [u, v] = planeAxes(axis);
    const strokes = [], point = [0, 0, 0];
    arcs.forEach(({component, from, to}, k) => {
        const color = coloring ? coloring[k] : component;
        const {start, count} = knot.components[component];
        const place = (at) => {
            const wrapped = wrap(at, count), vertex = Math.floor(wrapped);
            smoothPoint(knot, start + vertex, wrapped - vertex, point);
            return [point[u], point[v]];
        };
        let previous = place(from), at = from;
        while (at < to) {
            // Se detiene en los múltiplos de 1 / SUBDIVISIONS: los puntos no se deslizan al moverse el corte
            const end = Math.min(to, (Math.floor(at * SUBDIVISIONS + ROUNDING) + 1) / SUBDIVISIONS);
            const current = place(end);
            strokes.push(...previous, ...current, wrap((at + end) / 2 / count, 1), color);
            previous = current;
            at = end;
        }
    });
    return Float32Array.from(strokes);
}
