/** vectors.js — Cuentas con vectores sueltos. Los bucles de la relajación las hacen en el lugar, sin crear arrays. */

/**
 * Producto escalar, en el espacio.
 * @param {ArrayLike<number>} a
 * @param {ArrayLike<number>} b
 */
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Producto vectorial.
 * @param {ArrayLike<number>} a
 * @param {ArrayLike<number>} b
 */
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * El mismo vector con largo 1, en el plano o en el espacio; el nulo queda como está.
 * @param {ArrayLike<number>} vector
 * @returns {number[]}
 */
export function unit(vector) {
    // Sin repartir ni recorrer el array: se llama miles de veces por cuadro
    const [x, y, z] = vector;
    if (z === undefined) {
        const length = Math.hypot(x, y) || 1;
        return [x / length, y / length];
    }
    const length = Math.hypot(x, y, z) || 1;
    return [x / length, y / length, z / length];
}

/**
 * Distancia entre dos puntos del plano.
 * @param {ArrayLike<number>} a
 * @param {ArrayLike<number>} b
 */
export const planeDistance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * Vector unitario sobre un eje.
 * @param {number} axis — 0, 1 o 2
 * @param {number} [length] — con signo
 */
export const axisVector = (axis, length = 1) => [0, 1, 2].map((c) => (c === axis ? length : 0));

/**
 * Los otros dos ejes, en orden cíclico: los del plano que se ve al aplastar uno.
 * @param {number} axis — 0, 1 o 2
 * @returns {[number, number]}
 */
export const planeAxes = (axis) => [(axis + 1) % 3, (axis + 2) % 3];
