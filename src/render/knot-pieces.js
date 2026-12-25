/**
 * knot-pieces.js — Las piezas que se dibujan sobre el nudo: cuentas, varillas, flechas y puntos fijos. Sin WebGL: solo
 * arrays.
 *
 * Hay una forma de cada una, un sólido de revolución de radio 1 entre z = 0 y z = 1. Cada pieza la estira entre dos
 * puntos y le da su radio.
 */

import {farthestOrder} from './draw-order.js';
import {floatsOf} from './vertex-layout.js';

/** Cada vértice de una forma: dirección alrededor del eje (cos, sen); radio, z, y la normal en esos dos. */
export const SHAPE_LAYOUT = Object.freeze([2, 4]);
/** Cada pieza: comienzo; punta; radio; avance 0..1 sobre la curva, componente y valor para la escala de color. */
export const PIECE_LAYOUT = Object.freeze([3, 3, 1, 3]);
export const PIECE_FLOATS = floatsOf(PIECE_LAYOUT);

/** Caras alrededor del eje, y de un polo al otro de la cuenta. Las de la canica, más finas: se la mira de cerca. */
const SIDES = 16, BEAD_STEPS = 10, MARBLE_SIDES = 48, MARBLE_STEPS = 24;
/** Radio de la varilla respecto del de la cuenta. */
const STICK_RADIUS = 0.35;
/**
 * Flechas: cuánto sobresalen de las cuentas, respecto de su tamaño; cada cuánto hay una, en lados; y su largo, en
 * radios de su base.
 */
const ARROW_MARGIN = 0.12, ARROW_SPACING = 15, ARROW_LENGTH = 2.4;
/** Cuánto sobresale un punto fijo de la cuerda, en lados. */
const PIN_MARGIN = 0.9;

/**
 * Los perfiles, como tramos: cada uno une dos puntos {radio, z, normal}.
 * @typedef {[number, number, number, number]} ProfilePoint
 */

/**
 * El perfil de una bola, de polo a polo.
 * @param {number} steps — en cuántos tramos
 * @returns {[ProfilePoint, ProfilePoint][]}
 */
function ballProfile(steps) {
    const points = Array.from({length: steps + 1}, (_, k) => {
        const angle = Math.PI * k / steps, cos = Math.cos(angle), sin = Math.sin(angle);
        // La normal se corrige por lo que se estira: el diámetro a lo largo, el radio a lo ancho
        return [sin, (1 - cos) / 2, sin, -2 * cos];
    });
    return points.slice(1).map((end, k) => [points[k], end]);
}

/** Formas como triángulos sueltos, listos para dibujar. */
export const PieceShape = Object.freeze({
    BEAD: revolve(ballProfile(BEAD_STEPS)),
    MARBLE: revolve(ballProfile(MARBLE_STEPS), MARBLE_SIDES),
    STICK: revolve([[[1, 0, 1, 0], [1, 1, 1, 0]]]),
    ARROW: revolve([[[0, 0, 0, -1], [1, 0, 0, -1]], [[1, 0, 1, 1], [0, 1, 1, 1]]]),
});

/**
 * Hace girar un perfil alrededor del eje.
 * @param {[ProfilePoint, ProfilePoint][]} sections
 * @param {number} [sides] — caras alrededor del eje
 */
function revolve(sections, sides = SIDES) {
    const out = [];
    for (const [start, end] of sections) {
        for (let s = 0; s < sides; s++) {
            const [a, b] = [s, s + 1].map((k) => 2 * Math.PI * k / sides).map((t) => [Math.cos(t), Math.sin(t)]);
            for (const [side, point] of [[a, start], [b, start], [a, end], [a, end], [b, start], [b, end]]) {
                out.push(...side, ...point);
            }
        }
    }
    return Float32Array.from(out);
}

/**
 * Una cuenta en cada vértice.
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {number} radius — en lados
 * @param {Float64Array|null} values — por vértice, −1..1, para la escala de color
 */
export function beadPieces(knot, radius, values) {
    return piecesOf(knot, (i, position) => ({
        from: [position[0] - radius, position[1], position[2]], to: [position[0] + radius, position[1], position[2]],
        radius, step: 0, value: values?.[i] ?? 0,
    }));
}

/**
 * Las mismas piezas, de la más lejana a la más cercana.
 * @param {Float32Array} pieces
 * @param {number[]} eye — desde dónde se mira
 */
export function farthestPieces(pieces, eye) {
    const distance = Float32Array.from({length: pieces.length / PIECE_FLOATS}, (_, i) => (
        eye.reduce((sum, v, c) => {
            const o = i * PIECE_FLOATS + c;
            return sum + ((pieces[o] + pieces[o + 3]) / 2 - v) ** 2;
        }, 0)));
    const sorted = new Float32Array(pieces.length);
    farthestOrder(distance).forEach((piece, k) => {
        sorted.set(pieces.subarray(piece * PIECE_FLOATS, (piece + 1) * PIECE_FLOATS), k * PIECE_FLOATS);
    });
    return sorted;
}

/**
 * Una varilla en cada lado.
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {number} radius — el de las cuentas, en lados
 * @param {Float64Array|null} values — por vértice, −1..1, para la escala de color
 */
export function stickPieces(knot, radius, values) {
    return piecesOf(knot, (i, position) => {
        const end = knot.next[i];
        return {
            from: position, to: pointOf(knot, end), radius: STICK_RADIUS * radius, step: 0.5,
            value: values ? (values[i] + values[end]) / 2 : 0,
        };
    });
}

/**
 * Flechas repartidas a lo largo de cada curva, en el sentido en que se la recorre. Son para las cuentas, que no tienen
 * dónde pintarlas: ver paintedArrows().
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {number} radius — de las cuentas, en lados
 * @param {number} size — el de las flechas pintadas, en lados
 */
export function arrowPieces(knot, radius, size) {
    const base = radius + ARROW_MARGIN * size, half = ARROW_LENGTH * base / 2, out = [];
    knot.components.forEach(({start, count}, component) => {
        const total = Math.max(1, Math.round(count / ARROW_SPACING));
        for (let k = 0; k < total; k++) {
            const step = Math.floor((k + 0.5) * count / total), i = start + step;
            const at = pointOf(knot, i), before = pointOf(knot, knot.previous[i]), after = pointOf(knot, knot.next[i]);
            const along = after.map((v, c) => v - before[c]), length = Math.hypot(...along) || 1;
            const reach = along.map((v) => half * v / length);
            out.push(...at.map((v, c) => v - reach[c]), ...at.map((v, c) => v + reach[c]), base,
                step / count, component, 0);
        }
    });
    return Float32Array.from(out);
}

/**
 * Una bolita en cada vértice fijo, más grande que la cuerda.
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {number} radius — de la cuerda, en lados
 * @param {Iterable<number>} vertices
 */
export function pinPieces(knot, radius, vertices) {
    const size = radius + PIN_MARGIN;
    return Float32Array.from([...vertices].flatMap((vertex) => {
        const [x, y, z] = pointOf(knot, vertex);
        return [x - size, y, z, x + size, y, z, size, 0, knot.componentOf[vertex], 0];
    }));
}

/**
 * Una pieza por vértice.
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {(vertex: number, position: number[]) => {from: number[], to: number[], radius: number, step: number,
 *   value: number}} pieceAt — `step`: cuánto más adelante del vértice está su centro, en lados
 */
function piecesOf(knot, pieceAt) {
    const out = new Float32Array(knot.vertexCount * PIECE_FLOATS);
    for (let i = 0; i < knot.vertexCount; i++) {
        const {from, to, radius, step, value} = pieceAt(i, pointOf(knot, i)), component = knot.componentOf[i];
        const {start, count} = knot.components[component];
        out.set([...from, ...to, radius, (i - start + step) / count, component, value], i * PIECE_FLOATS);
    }
    return out;
}

/** @param {import('../core/knots/knot.js').Knot} knot @param {number} vertex */
const pointOf = ({positions}, vertex) => [0, 1, 2].map((c) => positions[3 * vertex + c]);
