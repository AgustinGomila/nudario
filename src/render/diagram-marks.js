/**
 * diagram-marks.js — Flechas y signos de un diagrama, con el formato de diagram-strokes.js. Sin WebGL.
 *
 * El signo de un cruce depende del sentido en que se recorren las cuerdas: por eso van juntos.
 */

import {smoothPoint} from '../core/geometry/curves.js';
import {planeAxes} from '../core/geometry/vectors.js';

/** Medidas de una flecha, en radios del trazo: entra en el ancho de la cuerda, sin taparla. */
const ARROW_LENGTH = 15;
const HEAD_LENGTH = 3.4;
const HEAD_HALF_WIDTH = 0.74;
/** Medio ancho de la línea de la flecha, ídem. */
export const ARROW_WIDTH = 0.25;
/** Tramos del cuerpo: sigue la curva. */
const ARROW_PIECES = 8;
/** Una flecha cada tantos lados de cuerda, y al menos una por arco si entra. */
const ARROW_SPACING = 22;

/** Índices de color de los signos. */
export const SIGN_COLOR = Object.freeze({PLUS: 0, MINUS: 1, GLYPH: 2});
/** Medio largo del trazo de + y −, en radios del disco. */
const GLYPH = 0.55;
/** Lo más que se aleja un disco de su cruce, en múltiplos de lo que necesita con hebras perpendiculares. */
const MAX_SHIFT = 2;
/** Evita dividir por cero cuando las dos hebras van casi juntas. */
const MIN_HALF_SINE = 1e-6;

/**
 * Flechas finas sobre los arcos, en el sentido de la cuerda.
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {import('../core/topology/diagram.js').Arc[]} arcs
 * @param {number} axis — el que se aplasta
 * @param {number} lineRadius
 * @returns {number[]}
 */
export function arrowStrokes(knot, arcs, axis, lineRadius) {
    const length = ARROW_LENGTH * lineRadius, strokes = [];
    for (const {component, from, to} of arcs) {
        if (to - from < length) continue;
        const {start, count} = knot.components[component];
        const amount = Math.max(1, Math.round((to - from) / ARROW_SPACING));
        for (let k = 0; k < amount; k++) {
            const tail = from + (to - from) * (k + 0.5) / amount - length / 2;
            const at = (part) => place(knot, start + (tail + part * length) % count, axis);
            for (let piece = 0; piece < ARROW_PIECES; piece++) {
                strokes.push(...at(piece / ARROW_PIECES).point, ...at((piece + 1) / ARROW_PIECES).point, 0, 0);
            }
            const {point: [x, y], along: [dx, dy]} = at(1), back = HEAD_LENGTH * lineRadius;
            for (const side of [HEAD_HALF_WIDTH * lineRadius, -HEAD_HALF_WIDTH * lineRadius]) {
                strokes.push(x - back * dx - side * dy, y - back * dy + side * dx, x, y, 0, 0);
            }
        }
    }
    return strokes;
}

/**
 * Un disco con + o − al lado de cada cruce.
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {import('../core/topology/crossings.js').Crossing[]} crossings
 * @param {number} axis
 * @param {number} lineRadius
 * @param {number} radius — del disco
 * @returns {{discs: number[], glyphs: number[]}}
 */
export function signStrokes(knot, crossings, axis, lineRadius, radius) {
    // La horizontal de cada pared: en x es el eje v; en z, el u. El piso no tiene, va con la de z
    const horizontal = axis === 2 ? [1, 0] : [0, 1], vertical = [horizontal[1], horizontal[0]];
    const discs = [], glyphs = [];
    for (const {over, under, sign} of crossings) {
        const top = place(knot, over, axis), bottom = place(knot, under, axis);
        // Entre las dos hebras, sin tapar el cruce; más lejos cuanto más cerrado es el ángulo
        const dx = top.along[0] - bottom.along[0], dy = top.along[1] - bottom.along[1];
        const size = Math.hypot(dx, dy) || 1;
        const halfSine = Math.sqrt(Math.max(0, 1 - size * size / 4));
        const shift = (lineRadius + radius) * Math.min(MAX_SHIFT, 1 / Math.max(halfSine, MIN_HALF_SINE)) / size;
        const x = top.point[0] + shift * dx, y = top.point[1] + shift * dy;
        discs.push(x, y, x, y, 0, sign > 0 ? SIGN_COLOR.PLUS : SIGN_COLOR.MINUS);
        for (const [u, v] of sign > 0 ? [horizontal, vertical] : [horizontal]) {
            const a = GLYPH * radius * u, b = GLYPH * radius * v;
            glyphs.push(x - a, y - b, x + a, y + b, 0, SIGN_COLOR.GLYPH);
        }
    }
    return {discs, glyphs};
}

/**
 * Punto y dirección unitaria, sobre la pared, en una posición de la curva (vértice + fracción).
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {number} position
 * @param {number} axis — el de la pared: 0, 1 o 2
 */
function place(knot, position, axis) {
    const [u, v] = planeAxes(axis), vertex = Math.floor(position);
    const point = [0, 0, 0], tangent = [0, 0, 0];
    smoothPoint(knot, vertex, position - vertex, point, 0, tangent);
    const size = Math.hypot(tangent[u], tangent[v]) || 1;
    return {point: [point[u], point[v]], along: [tangent[u] / size, tangent[v] / size]};
}
