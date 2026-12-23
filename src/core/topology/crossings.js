/**
 * crossings.js — Cruces de un nudo visto desde una dirección.
 */

import {axisVector} from '../geometry/rotation.js';

/**
 * @typedef {Object} Crossing
 * @property {number} over — posición sobre la curva de arriba: vértice + fracción del lado
 * @property {number} under — ídem, la de abajo
 * @property {number} overComponent
 * @property {number} underComponent
 * @property {1|-1} sign — +1 si es derecho
 */

/** Direcciones de vista candidatas, sin simetría con los nudos del catálogo. */
const DIRECTIONS = [
    [0.0131, 0.0273, 1], [1, 0.0313, 0.0177], [0.0219, 1, 0.0347],
    [0.613, 0.571, 0.547], [-0.587, 0.631, 0.507], [0.523, -0.617, 0.589], [0.557, 0.601, -0.573],
];

/**
 * Dos vectores unitarios que con `direction` forman una base ortonormal derecha.
 * @param {number[]} direction — hacia el observador; no hace falta que sea unitaria
 */
export function viewBasis(direction) {
    const norm = Math.hypot(...direction);
    const z = direction.map((v) => v / norm);
    // El eje menos alineado con z, para que el producto no se anule
    const axis = z.map(Math.abs).indexOf(Math.min(...z.map(Math.abs)));
    const x = cross(axisVector(axis), z);
    const length = Math.hypot(...x);
    const right = x.map((v) => v / length);
    return {right, up: cross(z, right), toward: z};
}

/**
 * @param {import('../knots/knot.js').Knot} knot
 * @param {number[]} direction — hacia el observador
 * @returns {Crossing[]}
 */
export function findCrossings(knot, direction) {
    const {vertexCount: n, next, componentOf} = knot;
    const {x, y, z} = project(knot, viewBasis(direction));
    const crossings = [];
    for (let i = 0; i < n; i++) {
        const i2 = next[i];
        const ux = x[i2] - x[i], uy = y[i2] - y[i];
        const minX = Math.min(x[i], x[i2]), maxX = Math.max(x[i], x[i2]);
        for (let j = i + 1; j < n; j++) {
            const j2 = next[j];
            if (j === i2 || j2 === i) continue;
            if (Math.max(x[j], x[j2]) < minX || Math.min(x[j], x[j2]) > maxX) continue;
            const vx = x[j2] - x[j], vy = y[j2] - y[j];
            const det = ux * vy - uy * vx;
            if (det === 0) continue;
            const wx = x[j] - x[i], wy = y[j] - y[i];
            const s = (wx * vy - wy * vx) / det, t = (wx * uy - wy * ux) / det;
            if (s < 0 || s >= 1 || t < 0 || t >= 1) continue;
            const iOver = z[i] + s * (z[i2] - z[i]) > z[j] + t * (z[j2] - z[j]);
            crossings.push({
                over: iOver ? i + s : j + t,
                under: iOver ? j + t : i + s,
                overComponent: componentOf[iOver ? i : j],
                underComponent: componentOf[iOver ? j : i],
                // det es la componente hacia el observador de (lado i) × (lado j)
                sign: (det > 0) === iOver ? 1 : -1,
            });
        }
    }
    return crossings;
}

/**
 * La vista con menos cruces entre las candidatas: para calcular invariantes, que no dependen de ella.
 * @param {import('../knots/knot.js').Knot} knot
 * @returns {{direction: number[], crossings: Crossing[]}}
 */
export function simplestView(knot) {
    return DIRECTIONS.map((direction) => ({direction, crossings: findCrossings(knot, direction)}))
        .reduce((best, candidate) => (candidate.crossings.length < best.crossings.length ? candidate : best));
}

/**
 * Número de enlace entre dos componentes: media suma de los signos de sus cruces.
 * @param {Crossing[]} crossings — de una misma vista
 * @param {number} a — una componente
 * @param {number} b — la otra
 */
export function linkingNumber(crossings, a, b) {
    let sum = 0;
    for (const {overComponent: o, underComponent: u, sign} of crossings) {
        if ((o === a && u === b) || (o === b && u === a)) sum += sign;
    }
    return sum / 2;
}

/**
 * Los de todos los pares de componentes: 0 con 1, 0 con 2, 1 con 2…
 * @param {Crossing[]} crossings — de una misma vista
 * @param {number} componentCount
 */
export function linkingNumbers(crossings, componentCount) {
    const numbers = [];
    for (let a = 0; a < componentCount; a++) {
        for (let b = a + 1; b < componentCount; b++) numbers.push(linkingNumber(crossings, a, b));
    }
    return numbers;
}

/**
 * Cruces cuyo signo se muestra: en un enlace, solo los de cuerdas distintas. La suma de esos es el doble
 * del número de enlace; la de un nudo depende del diagrama.
 * @param {Crossing[]} crossings
 * @param {number} componentCount
 * @returns {{crossings: Crossing[], sum: number}}
 */
export function signedCrossings(crossings, componentCount) {
    const shown = crossings.filter((c) => componentCount === 1 || c.overComponent !== c.underComponent);
    return {crossings: shown, sum: shown.reduce((sum, {sign}) => sum + sign, 0)};
}

/**
 * Coordenadas de cada vértice en la base de la vista; `z` crece hacia el observador.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {ReturnType<typeof viewBasis>} basis
 */
function project({positions: p, vertexCount: n}, {right, up, toward}) {
    const along = (axis) => Float64Array.from({length: n}, (_, i) =>
        p[3 * i] * axis[0] + p[3 * i + 1] * axis[1] + p[3 * i + 2] * axis[2]);
    return {x: along(right), y: along(up), z: along(toward)};
}

/**
 * Producto vectorial.
 * @param {number[]} a
 * @param {number[]} b
 */
function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
