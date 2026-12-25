/** redraw.js — Dibuja en el plano un nudo que ya está en el espacio, para saber cuál es y darle una dirección. */

import {alexanderOf} from '../topology/alexander.js';
import {viewBasis, viewsOf} from '../topology/crossings.js';
import {jonesPolynomial} from '../topology/jones.js';
import {closedLength, resampleClosed} from '../geometry/curves.js';
import {planeDistance} from '../geometry/vectors.js';
import {BOARD, createDrawing, MAX_CROSSINGS, topologyOf} from './drawing.js';
import {drawnEntry} from './entries.js';

/** Borde libre del cuadro. */
const MARGIN = 60;
/** Distancia entre los puntos del dibujo: si con la primera se pierde un cruce, se prueba con más puntos. */
const SPACINGS = Object.freeze([35, 22, 14]);
/** Mínimo de puntos de una curva. */
const MIN_POINTS = 8;

/**
 * @param {import('./knot.js').Knot} knot
 * @returns {import('./entries.js').DrawnEntry|null} null si está demasiado enredado para dibujarlo
 */
export function redraw(knot) {
    for (const {direction, crossings} of viewsOf(knot)) {
        if (crossings.length > MAX_CROSSINGS) break;
        for (const spacing of SPACINGS) {
            const drawing = drawView(knot, direction, crossings, spacing), entry = drawing && drawnEntry(drawing);
            if (entry) return entry;
        }
    }
    return null;
}

/**
 * @param {import('./knot.js').Knot} knot
 * @param {number[]} direction — hacia el observador
 * @param {import('../topology/crossings.js').Crossing[]} crossings — los de esa vista
 * @param {number} spacing — distancia entre los puntos
 * @returns {import('./drawing.js').Drawing|null} null si el dibujo no quedó con los mismos cruces
 */
function drawView(knot, direction, crossings, spacing) {
    const {right, up} = viewBasis(direction), p = knot.positions;
    const along = (axis, i) => axis[0] * p[3 * i] + axis[1] * p[3 * i + 1] + axis[2] * p[3 * i + 2];
    const flat = Array.from({length: knot.vertexCount}, (_, i) => [along(right, i), along(up, i)]);
    const [low, high] = [Math.min, Math.max].map((pick) => [0, 1].map((c) => (
        flat.reduce((best, point) => pick(best, point[c]), flat[0][c]))));
    const scale = (BOARD - 2 * MARGIN) / Math.max(high[0] - low[0], high[1] - low[1]);
    // La y del dibujo va para abajo
    const place = ([x, y]) => [MARGIN + scale * (x - low[0]), MARGIN + scale * (high[1] - y)];
    const curves = knot.components.map(({start, count}) => {
        const points = flat.slice(start, start + count).map((point) => [...place(point), 0]);
        const total = Math.max(MIN_POINTS, Math.round(closedLength(points) / spacing));
        return resampleClosed(points, total).map(([x, y]) => [Math.round(x), Math.round(y)]);
    });
    const drawing = createDrawing(curves, null, MAX_CROSSINGS);
    if (drawing?.crossings.length !== crossings.length) return null;
    const pointAt = (at) => {
        const i = Math.floor(at), t = at - i, [a, b] = [flat[i], flat[knot.next[i]]];
        return place([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
    };
    const pending = crossings.map((crossing) => ({...crossing, point: pointAt(crossing.over)}));
    const levelled = drawing.crossings.map((drawn) => {
        // El más cercano, y no se repite
        pending.sort((a, b) => planeDistance(a.point, drawn.point) - planeDistance(b.point, drawn.point));
        const {over, under, overComponent} = pending.shift();
        const {curve, at} = drawn.first;
        const {count, start} = knot.components[curve];
        const place01 = at / drawing.smooth[curve].length;
        const gap = (vertex) => Math.abs(((vertex - start) / count - place01 + 1.5) % 1 - 0.5);
        const firstOver = drawn.first.curve === drawn.second.curve ? gap(over) < gap(under) : overComponent === curve;
        return {...drawn, firstOver};
    });
    const found = {...drawing, crossings: levelled}, seen = topologyOf(found);
    return invariantsOf(knot, seen) === invariantsOf(knot, crossings) ? found : null;
}

/**
 * @param {import('./knot.js').Knot} knot
 * @param {import('../topology/crossings.js').Crossing[]} crossings
 */
function invariantsOf(knot, crossings) {
    const {lowest, coefficients} = jonesPolynomial(knot, crossings);
    return [alexanderOf(knot, crossings).join(), lowest, coefficients.join()].join('/');
}
