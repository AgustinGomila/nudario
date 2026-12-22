/** diagram-strokes.js — Los arcos de un diagrama como segmentos para dibujar. Sin WebGL. */

import {smoothPoint} from '../core/geometry/curves.js';

/** Segmentos por lado. */
const SUBDIVISIONS = 3;

/** Floats por segmento: (u, v) de cada punta, avance 0..1 sobre la curva, índice de color. */
export const STROKE_FLOATS = 6;

/**
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {import('../core/topology/diagram.js').Arc[]} arcs
 * @param {number} axis — el que se aplasta; u y v son los dos siguientes, en orden cíclico
 * @param {number[]|null} [coloring] — color de cada arco; sin él, el de su componente
 * @returns {Float32Array}
 */
export function diagramStrokes(knot, arcs, axis, coloring = null) {
    const u = (axis + 1) % 3, v = (axis + 2) % 3;
    const strokes = [], point = [0, 0, 0];
    arcs.forEach(({component, from, to}, k) => {
        const color = coloring ? coloring[k] : component;
        const {start, count} = knot.components[component];
        const place = (at) => {
            const wrapped = ((at % count) + count) % count, vertex = Math.floor(wrapped);
            smoothPoint(knot, start + vertex, wrapped - vertex, point);
            return [point[u], point[v]];
        };
        let previous = place(from), at = from;
        while (at < to) {
            // Se detiene en los múltiplos de 1 / SUBDIVISIONS: los puntos no se deslizan al moverse el corte
            const end = Math.min(to, (Math.floor(at * SUBDIVISIONS + 1e-6) + 1) / SUBDIVISIONS);
            const current = place(end);
            strokes.push(...previous, ...current, (((at + end) / 2 / count) % 1 + 1) % 1, color);
            previous = current;
            at = end;
        }
    });
    return Float32Array.from(strokes);
}
