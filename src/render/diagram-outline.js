/** diagram-outline.js — Un diagrama visto desde cualquier dirección, como puntos en el plano. Sin DOM. */

import {smoothPoint, wrap} from '../core/geometry/curves.js';
import {dot, unit} from '../core/geometry/vectors.js';
import {viewBasis} from '../core/topology/crossings.js';

/** Puntos por lado. */
const SUBDIVISIONS = 3;
/** Tramos de cada media vuelta de un contorno. */
const CAP_PIECES = 10;
/** Un punto de un contorno no puede estar más cerca de la línea que esta parte de su distancia. */
const CLEAR = 0.98;

/**
 * Coordenadas en unidades del nudo, con y hacia arriba.
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {{direction: number[], crossings: import('../core/topology/crossings.js').Crossing[],
 *   arcs: import('../core/topology/diagram.js').Arc[]}} diagram
 * @returns {{arcs: number[][][], crossings: {at: number[], beside: number[]}[]}} por arco, sus puntos en el
 *   sentido de la cuerda; por cruce, su lugar y hacia dónde hay espacio para un cartel (unitario)
 */
export function diagramOutline(knot, {direction, crossings, arcs}) {
    const {right, up} = viewBasis(direction), point = [0, 0, 0], tangent = [0, 0, 0];
    const flat = (v) => [right, up].map((axis) => dot(v, axis));
    const evaluate = (position) => smoothPoint(knot, Math.floor(position), position % 1, point, 0, tangent);

    const lines = arcs.map(({component, from, to}) => {
        const {start, count} = knot.components[component];
        const pieces = Math.max(1, Math.ceil((to - from) * SUBDIVISIONS));
        return Array.from({length: pieces + 1}, (_, k) => {
            const at = from + (to - from) * k / pieces;
            evaluate(start + wrap(at, count));
            return flat(point);
        });
    });
    const marks = crossings.map(({over, under}) => {
        evaluate(over);
        const at = flat(point), top = unit(flat(tangent));
        evaluate(under);
        const bottom = unit(flat(tangent));
        // Entre las dos hebras, no encima de ninguna
        return {at, beside: unit([top[0] - bottom[0], top[1] - bottom[1]])};
    });
    return {arcs: lines, crossings: marks};
}

/**
 * Contorno de una línea: la rodea de los dos lados, siguiendo su curva, y la cierra con media vuelta en cada punta.
 * @param {number[][]} points — xy de cada punto
 * @param {number} distance — de la línea al contorno
 * @returns {number[][]} xy, en orden; es una curva cerrada
 */
export function contourOf(points, distance) {
    const angles = points.map((_, k) => {
        const [ax, ay] = points[Math.max(0, k - 1)], [bx, by] = points[Math.min(points.length - 1, k + 1)];
        return Math.atan2(by - ay, bx - ax);
    });
    const beside = (k, turn) => {
        const [x, y] = points[k], angle = angles[k] + turn;
        return [x + distance * Math.cos(angle), y + distance * Math.sin(angle)];
    };
    const last = points.length - 1, quarter = Math.PI / 2;
    // De un costado al otro, por afuera de la punta
    const cap = (k, from) => Array.from({length: CAP_PIECES - 1}, (_, i) =>
        beside(k, from - Math.PI * (i + 1) / CAP_PIECES));
    const contour = [
        ...points.map((_, k) => beside(k, quarter)), ...cap(last, quarter),
        ...points.map((_, k) => beside(last - k, -quarter)), ...cap(0, -quarter),
    ];
    // Por adentro de una curva cerrada, el costado se enredaría consigo mismo: esos puntos quedan pegados a la línea
    return contour.filter(([x, y]) => points.every(([px, py]) => Math.hypot(px - x, py - y) > CLEAR * distance));
}
