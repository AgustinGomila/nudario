/**
 * grid-drawing.js — Pasa un nudo a un dibujo hecho solo de tramos horizontales y verticales, donde los verticales
 * van siempre por arriba.
 *
 * Primero se endereza la cuerda: se saca un vértice cuando nada atraviesa el triángulo que forma con sus vecinos, y
 * quedan pocos segmentos. Después se la mira desde donde menos se cruza. En cada cruce, el más parado de los dos pasa a
 * ser vertical y el otro horizontal; si el horizontal quedó por arriba, se gira el cruce un cuarto de vuelta. Cada
 * segmento que falta se cambia por una escuadra, si en el triángulo del medio no hay nada, o se parte en dos.
 */

import {dot} from '../geometry/vectors.js';
import {simplestView, viewBasis} from './crossings.js';

/** @typedef {[number, number]} PlanePoint */

/** Holgura relativa con que se da por tocado un triángulo: ante la duda, no se saca el vértice. */
const TOUCH = 1e-6;
/** Una cuerda cerrada no tiene menos vértices. */
const FEWEST_VERTICES = 3;
/** Qué parte de la distancia a lo más cercano ocupa el cuadrado de cada cruce. */
const BOX = 0.4;
/** Desde dónde se mira un segmento vecino, respecto del lado menor del triángulo: la punta que comparten no cuenta. */
const SKIPPED = 1e-3;
/** Un cruce girado un cuarto de vuelta: de oeste a este por arriba y de sur a norte por abajo. */
const TURNED_OVER = Object.freeze([[-2, 0], [-2, -1], [0, -1], [0, 1], [2, 1], [2, 0]]);
const TURNED_UNDER = Object.freeze([[0, -2], [1, -2], [1, 0], [-1, 0], [-1, 2], [0, 2]]);
/** Lo que mide su unidad, respecto de lo que hay libre alrededor del cruce. */
const TURNED_SCALE = 1 / 4;

/**
 * @param {import('../knots/knot.js').Knot} knot
 * @returns {PlanePoint[][]} las esquinas de cada cuerda: un tramo horizontal, uno vertical, y así
 */
export function gridDrawing(knot) {
    const sticks = asKnot(straighten(knot)), {direction, crossings} = simplestView(sticks);
    return cornersOf(squareOff(squareCrossings(sticks, crossings, viewBasis(direction))));
}

// ─── Enderezar ────────────────────────────────────────────────────────────

/**
 * Las mismas cuerdas con los menos vértices que se pueda, sin que nada se atraviese.
 * @param {import('../knots/knot.js').Knot} knot
 * @returns {number[][][]} xyz de cada vértice, por cuerda
 */
function straighten({positions, components}) {
    const ropes = components.map(({start, count}) => Array.from({length: count}, (_, k) => (
        Array.from(positions.subarray(3 * (start + k), 3 * (start + k) + 3)))));
    for (let removed = true; removed;) {
        removed = false;
        for (const rope of ropes) {
            // De a uno por medio: sacar varios seguidos deja una sola punta muy larga
            for (let k = 0; k < rope.length && rope.length > FEWEST_VERTICES; k++) {
                if (!isLoose(ropes, rope, k)) continue;
                rope.splice(k, 1);
                removed = true;
            }
        }
    }
    return ropes;
}

/**
 * Nada atraviesa el triángulo de un vértice con sus dos vecinos: se lo puede sacar.
 * @param {number[][][]} ropes
 * @param {number[][]} rope — la suya
 * @param {number} k — su lugar en ella
 */
function isLoose(ropes, rope, k) {
    const n = rope.length, before = (k + n - 1) % n, after = (k + 1) % n;
    const a = rope[before], b = rope[k], c = rope[after];
    return ropes.every((other) => other.every((from, i) => {
        const j = (i + 1) % other.length;
        // Los lados que tocan el triángulo en una punta no lo atraviesan
        if (other === rope && [i, j].some((v) => v === before || v === k || v === after)) return true;
        return !pierces(from, other[j], a, b, c);
    }));
}

/**
 * El segmento p-q atraviesa el triángulo a-b-c, o casi.
 * @param {number[]} p
 * @param {number[]} q
 * @param {number[]} a
 * @param {number[]} b
 * @param {number[]} c
 */
function pierces(p, q, a, b, c) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2], qx = q[0] - a[0], qy = q[1] - a[1], qz = q[2] - a[2];
    const from = nx * px + ny * py + nz * pz, to = nx * qx + ny * qy + nz * qz;
    const area = nx * nx + ny * ny + nz * nz, slack = TOUCH * area;
    if ((from > slack && to > slack) || (from < -slack && to < -slack)) return false;
    if (Math.abs(from - to) <= slack) return true;   // en el mismo plano: no se arriesga
    const t = from / (from - to), x = px + t * (qx - px), y = py + t * (qy - py), z = pz + t * (qz - pz);
    // Coordenadas del punto sobre los lados del triángulo
    const s = (nx * (y * vz - z * vy) + ny * (z * vx - x * vz) + nz * (x * vy - y * vx)) / area;
    const r = (nx * (uy * z - uz * y) + ny * (uz * x - ux * z) + nz * (ux * y - uy * x)) / area;
    return s >= -TOUCH && r >= -TOUCH && s + r <= 1 + TOUCH;
}

/**
 * Las cuerdas enderezadas, con la forma de un Knot: Knot.fromCurves() les agregaría vértices.
 * @param {number[][][]} ropes
 */
function asKnot(ropes) {
    const components = [], next = [], componentOf = [];
    for (const [c, rope] of ropes.entries()) {
        const start = next.length, count = rope.length;
        components.push({start, count});
        for (let k = 0; k < count; k++) {
            next.push(start + (k + 1) % count);
            componentOf.push(c);
        }
    }
    return {positions: Float64Array.from(ropes.flat(2)), vertexCount: next.length, next, componentOf, components};
}

// ─── A escuadra ───────────────────────────────────────────────────────────

/**
 * El dibujo en el plano, con un tramo horizontal y uno vertical en cada cruce, el vertical por arriba.
 * @param {ReturnType<typeof asKnot>} sticks
 * @param {import('./crossings.js').Crossing[]} crossings
 * @param {ReturnType<typeof viewBasis>} basis
 * @returns {PlanePoint[][]} por cuerda; fuera de los cruces quedan segmentos inclinados
 */
function squareCrossings({positions, vertexCount, next, components}, crossings, {right, up}) {
    const points = Array.from({length: vertexCount}, (_, i) => {
        const at = positions.subarray(3 * i, 3 * i + 3);
        return [dot(at, right), dot(at, up)];
    });
    /** Por segmento, los cruces en los que está: { at, path }. */
    const passes = points.map(() => []);
    for (const {over, under} of crossings) {
        const i = Math.floor(over), j = Math.floor(under);
        const center = between(points[i], points[next[i]], over - i);
        const half = BOX * Math.min(...points.map((point, k) => {
            const ends = [point, points[next[k]]];
            return k === i || k === j ? Math.min(...ends.map((end) => distance(center, end, end)))
                : distance(center, ...ends);
        }));
        const [a, b] = [i, j].map((k) => points[next[k]].map((v, c) => v - points[k][c]));
        const upright = Math.abs(a[1] * b[0]) > Math.abs(b[1] * a[0]);
        const [overPath, underPath] = crossingPaths(center, half, a, b, upright);
        passes[i].push({at: over - i, path: overPath});
        passes[j].push({at: under - j, path: underPath});
    }
    return components.map(({start, count}) => points.slice(start, start + count).flatMap((point, k) => (
        [point, ...passes[start + k].sort((p, q) => p.at - q.at).flatMap(({path}) => path)])));
}

/**
 * Por dónde pasan las dos hebras de un cruce, adentro de un cuadrado.
 * @param {PlanePoint} center
 * @param {number} half — medio lado del cuadrado
 * @param {number[]} over — dirección de la de arriba
 * @param {number[]} under — ídem, la de abajo
 * @param {boolean} upright — la de arriba es la más parada
 * @returns {PlanePoint[][]} la de arriba y la de abajo
 */
function crossingPaths(center, half, over, under, upright) {
    const [tall, wide] = [upright ? over : under, upright ? under : over].map((v) => {
        const size = half / Math.max(...v.map(Math.abs));
        return v.map((c) => c * size);
    });
    const at = ([x, y]) => [center[0] + x, center[1] + y];
    const [tx, ty] = tall, [wx, wy] = wide;
    const tallPath = [[-tx, -ty], [0, -ty], [0, ty], [tx, ty]].map(at);
    const widePath = [[-wx, -wy], [-wx, 0], [wx, 0], [wx, wy]].map(at);
    if (upright) return [tallPath, widePath];
    // El horizontal va por arriba: en el medio se gira el cruce
    const scale = TURNED_SCALE * Math.min(Math.abs(ty), Math.abs(wx));
    const turned = (path, forward) => (forward ? path : path.toReversed()).map(([x, y]) => at([scale * x, scale * y]));
    widePath.splice(2, 0, ...turned(TURNED_OVER, wx > 0));
    tallPath.splice(2, 0, ...turned(TURNED_UNDER, ty > 0));
    return [widePath, tallPath];
}

/**
 * Cambia cada segmento inclinado por escuadras, sin que el dibujo toque nada.
 * @param {PlanePoint[][]} ropes — de squareCrossings()
 * @returns {PlanePoint[][]}
 */
function squareOff(ropes) {
    for (const rope of ropes) {
        for (let k = 0; k < rope.length; k++) {
            const a = rope[k], b = rope[(k + 1) % rope.length];
            if (a[0] === b[0] || a[1] === b[1]) continue;
            const corner = [[b[0], a[1]], [a[0], b[1]]].find((point) => isClear(ropes, rope, k, point));
            rope.splice(k + 1, 0, corner ?? between(a, b, 1 / 2));
            if (!corner) k--;   // las dos mitades, de nuevo
        }
    }
    return ropes;
}

/**
 * En el triángulo de un segmento y la esquina de su escuadra no hay nada más.
 * @param {PlanePoint[][]} ropes
 * @param {PlanePoint[]} rope — la del segmento
 * @param {number} k — su lugar en ella
 * @param {PlanePoint} corner
 */
function isClear(ropes, rope, k, corner) {
    const n = rope.length, a = rope[k], b = rope[(k + 1) % n], triangle = [a, corner, b];
    // Del vecino se saltea menos que el triángulo: con una fracción de su propio largo se pasaría por alto un cruce
    const skipped = SKIPPED * Math.min(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
    const trimmed = (from, to) => (
        between(from, to, Math.min(SKIPPED, skipped / Math.hypot(to[0] - from[0], to[1] - from[1]))));
    return ropes.every((other) => other.every((from, i) => {
        let start = from, end = other[(i + 1) % other.length];
        if (other === rope) {
            if (i === k) return true;
            if (i === (k + 1) % n) start = trimmed(start, end);
            if (i === (k + n - 1) % n) end = trimmed(end, start);
        }
        return !touches(start, end, triangle);
    }));
}

/**
 * El segmento p-q toca el triángulo.
 * @param {PlanePoint} p
 * @param {PlanePoint} q
 * @param {PlanePoint[]} triangle
 */
function touches(p, q, triangle) {
    for (const c of [0, 1]) {
        const [a, b, d] = triangle.map((point) => point[c]);
        if (Math.max(p[c], q[c]) < Math.min(a, b, d) || Math.min(p[c], q[c]) > Math.max(a, b, d)) return false;
    }
    // Separados por la recta del segmento, o por la de uno de los lados
    const sides = triangle.map((point) => side(p, q, point));
    if (sides.every((s) => s > 0) || sides.every((s) => s < 0)) return false;
    return triangle.every((a, k) => {
        const b = triangle[(k + 1) % 3], inside = side(a, b, triangle[(k + 2) % 3]);
        return side(a, b, p) * inside >= 0 || side(a, b, q) * inside >= 0;
    });
}

/**
 * Las esquinas donde la cuerda dobla, empezando por un tramo horizontal.
 * @param {PlanePoint[][]} ropes — solo con tramos horizontales y verticales
 */
function cornersOf(ropes) {
    return ropes.map((rope) => {
        const n = rope.length, isFlat = (k) => rope[k % n][1] === rope[(k + 1) % n][1];
        const corners = rope.filter((_, k) => isFlat(k) !== isFlat(k + n - 1));
        return corners[0][1] === corners[1][1] ? corners : [...corners.slice(1), corners[0]];
    });
}

/**
 * De qué lado de la recta a-b está un punto: el signo; 0, encima.
 * @param {PlanePoint} a
 * @param {PlanePoint} b
 * @param {PlanePoint} point
 */
const side = (a, b, point) => (b[0] - a[0]) * (point[1] - a[1]) - (b[1] - a[1]) * (point[0] - a[0]);

/**
 * @param {PlanePoint} a
 * @param {PlanePoint} b
 * @param {number} t — 0 en a, 1 en b
 * @returns {PlanePoint}
 */
const between = (a, b, t) => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];

/**
 * Lado del cuadrado más grande, en medios, que un segmento no toca: nunca más que la verdadera.
 * @param {PlanePoint} center
 * @param {PlanePoint} a
 * @param {PlanePoint} b
 */
function distance(center, a, b) {
    const ux = b[0] - a[0], uy = b[1] - a[1], wx = center[0] - a[0], wy = center[1] - a[1];
    const t = Math.min(1, Math.max(0, (wx * ux + wy * uy) / (ux * ux + uy * uy || 1)));
    return Math.hypot(wx - t * ux, wy - t * uy) * Math.SQRT1_2;
}
