/** diagram-outline.js — Un diagrama visto desde cualquier dirección, como puntos en el plano. Sin DOM. */

import {smoothPoint} from '../core/geometry/curves.js';
import {viewBasis} from '../core/topology/crossings.js';

/** Puntos por lado. */
const SUBDIVISIONS = 3;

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
    const flat = (v) => [right, up].map((axis) => v[0] * axis[0] + v[1] * axis[1] + v[2] * axis[2]);
    const evaluate = (position) => smoothPoint(knot, Math.floor(position), position % 1, point, 0, tangent);

    const lines = arcs.map(({component, from, to}) => {
        const {start, count} = knot.components[component];
        const pieces = Math.max(1, Math.ceil((to - from) * SUBDIVISIONS));
        return Array.from({length: pieces + 1}, (_, k) => {
            const at = from + (to - from) * k / pieces;
            evaluate(start + ((at % count) + count) % count);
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
 * El mismo vector con largo 1.
 * @param {number[]} vector — xy
 */
function unit([x, y]) {
    const size = Math.hypot(x, y) || 1;
    return [x / size, y / size];
}
