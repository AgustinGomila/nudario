/**
 * curves.js — Curvas cerradas como listas de puntos [x, y, z].
 *
 * Es la forma de trabajo de los generadores de nudos (pocas llamadas, código legible). La
 * simulación usa el array plano de Knot.
 */

/** @typedef {[number, number, number]} Point */

/**
 * Muestrea una función de período 2π.
 * @param {(t: number) => Point} curve
 * @param {number} count — cantidad de puntos
 * @returns {Point[]}
 */
export function sampleClosed(curve, count) {
    return Array.from({length: count}, (_, i) => curve(2 * Math.PI * i / count));
}

/** Largo de la curva cerrada. @param {Point[]} points */
export function closedLength(points) {
    let total = 0;
    for (let i = 0; i < points.length; i++) {
        total += Math.hypot(...difference(points[(i + 1) % points.length], points[i]));
    }
    return total;
}

/**
 * Curva cerrada con `count` puntos a igual distancia sobre la original.
 * @param {Point[]} points
 * @param {number} count
 * @returns {Point[]}
 */
export function resampleClosed(points, count) {
    const spacing = closedLength(points) / count;
    const result = [];
    let edge = 0, start = points[0], end = points[1 % points.length];
    let edgeLength = Math.hypot(...difference(end, start));
    let walked = 0;   // largo recorrido hasta el comienzo del lado actual
    for (let k = 0; k < count; k++) {
        const target = k * spacing;
        while (walked + edgeLength < target && edge < points.length - 1) {
            walked += edgeLength;
            edge++;
            start = end;
            end = points[(edge + 1) % points.length];
            edgeLength = Math.hypot(...difference(end, start));
        }
        const t = edgeLength > 0 ? (target - walked) / edgeLength : 0;
        result.push([0, 1, 2].map((c) => start[c] + t * (end[c] - start[c])));
    }
    return result;
}

/**
 * Resta de dos puntos.
 * @param {Point} a
 * @param {Point} b
 */
function difference(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

/**
 * Punto de la curva suave (Catmull–Rom) que pasa por los vértices de un nudo.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {number} vertex — inicio del lado
 * @param {number} t — 0..1 sobre el lado
 * @param {Float64Array|Float32Array|number[]} point — recibe xyz en point[o..]
 * @param {number} [o]
 * @param {Float64Array|number[]|null} [tangent] — ídem, la derivada sin normalizar
 */
export function smoothPoint({positions: p, next, previous}, vertex, t, point, o = 0, tangent = null) {
    const p0 = 3 * previous[vertex], p1 = 3 * vertex, p2 = 3 * next[vertex], p3 = 3 * next[next[vertex]];
    for (let c = 0; c < 3; c++) {
        const b = (p[p2 + c] - p[p0 + c]) / 2, e = (p[p3 + c] - p[p1 + c]) / 2, d = p[p2 + c] - p[p1 + c];
        const q = 3 * d - 2 * b - e, r = b + e - 2 * d;
        point[o + c] = p[p1 + c] + t * (b + t * (q + t * r));
        if (tangent) tangent[o + c] = b + t * (2 * q + 3 * t * r);
    }
}

/**
 * La curva suave entera, con smoothPoint() en puntos parejos de cada lado. Está escrita aparte porque se pide en cada
 * cuadro: así tarda bastante menos que punto por punto.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {number} perSide — puntos por lado; el primero es el vértice
 * @param {Float64Array} points — recibe el xyz de cada punto
 * @param {Float64Array|null} [tangents] — ídem, la dirección de la curva, unitaria
 */
export function smoothCurve({positions: p, next, previous, vertexCount}, perSide, points, tangents = null) {
    for (let i = 0, o = 0; i < vertexCount; i++) {
        const p0 = 3 * previous[i], p1 = 3 * i, p2 = 3 * next[i], p3 = 3 * next[next[i]];
        for (let s = 0; s < perSide; s++, o += 3) {
            const t = s / perSide;
            let square = 0;
            for (let c = 0; c < 3; c++) {
                const b = (p[p2 + c] - p[p0 + c]) / 2, e = (p[p3 + c] - p[p1 + c]) / 2, d = p[p2 + c] - p[p1 + c];
                const q = 3 * d - 2 * b - e, r = b + e - 2 * d, slope = b + t * (2 * q + 3 * t * r);
                points[o + c] = p[p1 + c] + t * (b + t * (q + t * r));
                if (tangents) tangents[o + c] = slope;
                square += slope * slope;
            }
            if (!tangents) continue;
            // Math.hypot tarda varias veces más
            const length = Math.sqrt(square) || 1;
            for (let c = 0; c < 3; c++) tangents[o + c] /= length;
        }
    }
}

/**
 * Centro geométrico de la cuerda: el promedio de sus puntos según el largo, estén como estén repartidos los vértices.
 * @param {Float64Array} p — xyz por vértice
 * @param {Int32Array} next — el siguiente de cada uno
 * @returns {number[]}
 */
export function ropeCenter(p, next) {
    const sum = [0, 0, 0];
    let total = 0;
    for (let i = 0; i < next.length; i++) {
        const a = 3 * i, b = 3 * next[i];
        const length = Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]);
        total += length;
        for (let c = 0; c < 3; c++) sum[c] += length * (p[a + c] + p[b + c]) / 2;
    }
    return sum.map((v) => v / total);
}

/**
 * Lleva una posición sobre una curva cerrada a 0..count.
 * @param {number} at — puede pasarse, para cualquier lado
 * @param {number} count — largo de la vuelta
 */
export function wrap(at, count) {
    // Casi siempre ya está ahí. Da justo lo mismo que el resto, sin dividir: se llama miles de veces por cuadro
    const next = at + count;
    return at >= 0 && next < 2 * count ? next - count : ((at % count) + count) % count;
}

/**
 * El mismo avance sobre una curva cerrada, por el camino corto.
 * @param {number} advance — con signo
 * @param {number} count — largo de la vuelta
 */
export const shortWay = (advance, count) => advance - count * Math.round(advance / count);

/** Tramos entre dos puntos de closedCurve(). */
const CURVE_DETAIL = 12;

/**
 * La curva suave de Catmull–Rom que pasa por esos puntos, cerrada.
 * @param {number[][]} points — en el plano o en el espacio
 * @returns {number[][]} CURVE_DETAIL puntos por cada uno
 */
export function closedCurve(points) {
    const n = points.length;
    return points.flatMap((p1, i) => {
        const p0 = points[(i + n - 1) % n], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
        return Array.from({length: CURVE_DETAIL}, (_, k) => {
            const t = k / CURVE_DETAIL;
            return p1.map((value, c) => {
                const b = (p2[c] - p0[c]) / 2, e = (p3[c] - p1[c]) / 2, d = p2[c] - value;
                return value + t * (b + t * (3 * d - 2 * b - e + t * (b + e - 2 * d)));
            });
        });
    });
}
