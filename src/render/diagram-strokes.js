/** diagram-strokes.js — Los arcos de un diagrama como segmentos para dibujar. Sin WebGL. */

import {smoothCurve, smoothPoint, wrap} from '../core/geometry/curves.js';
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
 * La cuerda suavizada, para diagramStrokes(): sirve para todas las paredes.
 * @param {import('../core/knots/knot.js').Knot} knot
 * @returns {Float64Array} xyz, SUBDIVISIONS por lado
 */
export function strokePoints(knot) {
    const points = new Float64Array(3 * SUBDIVISIONS * knot.vertexCount);
    smoothCurve(knot, SUBDIVISIONS, points);
    return points;
}

/**
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {Float64Array} points — de strokePoints()
 * @param {import('../core/topology/diagram.js').Arc[]} arcs
 * @param {number} axis — el que se aplasta; u y v son los dos siguientes, en orden cíclico
 * @param {number[]|null} [coloring] — color de cada arco; sin él, el de su componente
 * @param {number[]|null} [turns] — por arco, de 0 a 1: su lugar en la rueda de colores, en lugar del avance
 * @returns {Float32Array}
 */
export function diagramStrokes(knot, points, arcs, axis, coloring = null, turns = null) {
    const [u, v] = planeAxes(axis), cut = [0, 0, 0];
    // Uno por cada punto que pasa el arco, y los dos de las puntas
    const most = arcs.reduce((sum, {from, to}) => sum + Math.ceil((to - from) * SUBDIVISIONS) + 2, 0);
    const strokes = new Float32Array(most * STROKE_FLOATS);
    let o = 0;
    arcs.forEach(({component, from, to}, k) => {
        const color = coloring ? coloring[k] : component;
        const {start, count} = knot.components[component], total = count * SUBDIVISIONS;
        const placeCut = (at) => {
            const wrapped = wrap(at, count), vertex = Math.floor(wrapped);
            smoothPoint(knot, start + vertex, wrapped - vertex, cut);
        };
        placeCut(from);
        let x = cut[u], y = cut[v], at = from;
        // Se detiene en los puntos de la curva: así no se deslizan al moverse el corte
        for (let stop = Math.floor(from * SUBDIVISIONS + ROUNDING) + 1; at < to; stop++) {
            const end = Math.min(to, stop / SUBDIVISIONS);
            let endX, endY;
            if (end < to) {
                const point = 3 * (start * SUBDIVISIONS + wrap(stop, total));
                endX = points[point + u];
                endY = points[point + v];
            } else {
                placeCut(to);
                endX = cut[u];
                endY = cut[v];
            }
            strokes[o++] = x;
            strokes[o++] = y;
            strokes[o++] = endX;
            strokes[o++] = endY;
            strokes[o++] = turns ? turns[k] : wrap((at + end) / 2 / count, 1);
            strokes[o++] = color;
            x = endX;
            y = endY;
            at = end;
        }
    });
    return strokes.subarray(0, o);
}
