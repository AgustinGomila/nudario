/**
 * curves.js — Curvas cerradas como listas de puntos [x, y, z].
 *
 * Es la forma de trabajo de los generadores de nudos (pocas llamadas, código legible). La
 * simulación usa el array plano de Knot.
 */

/** @typedef {[number, number, number]} Point */

/** Muestrea una función de período 2π. @returns {Point[]} */
export function sampleClosed(curve, count) {
    return Array.from({length: count}, (_, i) => curve(2 * Math.PI * i / count));
}

/** Largo de la curva cerrada. @param {Point[]} points */
export function closedLength(points) {
    let total = 0;
    for (let i = 0; i < points.length; i++) total += Math.hypot(...difference(points[(i + 1) % points.length], points[i]));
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

function difference(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
