/** rotation.js — Ejes y giros en el espacio. */

/** Un grado, en radianes. */
export const DEGREE = Math.PI / 180;

/**
 * Vector unitario sobre un eje.
 * @param {number} axis — 0, 1 o 2
 * @param {number} [length] — con signo
 */
export const axisVector = (axis, length = 1) => [0, 1, 2].map((c) => (c === axis ? length : 0));

/**
 * Gira en el lugar todos los vectores de un array plano xyz (fórmula de Rodrigues).
 * @param {Float64Array} vectors
 * @param {number[]} axis — unitario
 * @param {number} angle — radianes, con la regla de la mano derecha
 */
export function rotateVectors(vectors, [x, y, z], angle) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    for (let i = 0; i < vectors.length; i += 3) {
        const a = vectors[i], b = vectors[i + 1], c = vectors[i + 2];
        const along = (x * a + y * b + z * c) * (1 - cos);
        vectors[i] = cos * a + sin * (y * c - z * b) + along * x;
        vectors[i + 1] = cos * b + sin * (z * a - x * c) + along * y;
        vectors[i + 2] = cos * c + sin * (x * b - y * a) + along * z;
    }
}

/**
 * De los ejes de la escena a otros.
 * @param {Float64Array} vectors — xyz de cada uno
 * @param {Float64Array} frame — los otros ejes, uno detrás de otro, vistos desde la escena
 */
export function toFrame(vectors, frame) {
    const own = new Float64Array(vectors.length);
    for (let i = 0; i < vectors.length; i += 3) {
        const [x, y, z] = [vectors[i], vectors[i + 1], vectors[i + 2]];
        for (let c = 0; c < 3; c++) own[i + c] = x * frame[3 * c] + y * frame[3 * c + 1] + z * frame[3 * c + 2];
    }
    return own;
}

/**
 * La vuelta de toFrame, escrita en `out`.
 * @param {Float64Array} own — xyz de cada vector, en los otros ejes
 * @param {Float64Array} frame — esos ejes, uno detrás de otro, vistos desde la escena
 * @param {Float64Array} out — recibe xyz en los ejes de la escena
 */
export function fromFrame(own, frame, out) {
    for (let i = 0; i < own.length; i += 3) {
        const [x, y, z] = [own[i], own[i + 1], own[i + 2]];
        for (let c = 0; c < 3; c++) out[i + c] = x * frame[c] + y * frame[3 + c] + z * frame[6 + c];
    }
}
