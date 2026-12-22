/** rotation.js — Giros en el espacio. */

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
