/** curvature.js — Cuánto se dobla la cuerda en cada vértice. */

/** Radianes por lado que ya son una curva cerrada: un círculo de unos 25 lados. */
const TIGHT_CURVATURE = 0.25;

/**
 * Curvatura en cada vértice: el ángulo que dobla, dividido por el largo que le toca.
 * @param {import('../knots/knot.js').Knot} knot
 * @returns {Float64Array} radianes por unidad de largo
 */
export function curvatures({positions: p, vertexCount, next, previous}) {
    return Float64Array.from({length: vertexCount}, (_, i) => {
        const a = 3 * previous[i], b = 3 * i, c = 3 * next[i];
        const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
        const vx = p[c] - p[b], vy = p[c + 1] - p[b + 1], vz = p[c + 2] - p[b + 2];
        const turn = Math.atan2(Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx),
            ux * vx + uy * vy + uz * vz);
        const length = (Math.hypot(ux, uy, uz) + Math.hypot(vx, vy, vz)) / 2;
        return length > 0 ? turn / length : 0;
    });
}

/**
 * Curvatura total: cuánto gira en total la dirección de la cuerda, sumando todas las curvas.
 * @param {import('../knots/knot.js').Knot} knot
 * @returns {number} en vueltas: un círculo da 1
 */
export function totalTurns(knot) {
    const {positions: p, next, previous} = knot;
    const side = (i, j) => Math.hypot(p[3 * i] - p[3 * j], p[3 * i + 1] - p[3 * j + 1], p[3 * i + 2] - p[3 * j + 2]);
    return curvatures(knot).reduce((sum, v, i) => sum + v * (side(i, next[i]) + side(i, previous[i])) / 2, 0)
        / (2 * Math.PI);
}

/**
 * La curvatura para una escala de color, la misma en todos los nudos: −1 es recta; 1, muy doblada.
 * @param {import('../knots/knot.js').Knot} knot
 */
export function curvatureScale(knot) {
    return curvatures(knot).map((v) => 2 * Math.min(1, v / TIGHT_CURVATURE) - 1);
}
