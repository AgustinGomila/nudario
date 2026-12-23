/** matrix.js — Matrices 4×4 por columnas, como las espera WebGL. */

/**
 * Proyección en perspectiva.
 * @param {number} fovY — ángulo vertical, en radianes
 * @param {number} aspect — ancho / alto
 * @param {number} near — distancia al plano cercano
 * @param {number} far — ídem, al lejano
 */
export function perspective(fovY, aspect, near, far) {
    const f = 1 / Math.tan(fovY / 2), depth = near - far;
    return Float32Array.of(f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / depth, -1, 0, 0, 2 * far * near / depth, 0);
}

/**
 * Vista desde `eye` con la base ortonormal de la cámara (`back` apunta hacia el observador).
 * @param {number[]} eye
 * @param {{right: number[], up: number[], back: number[]}} basis
 */
export function view(eye, {right, up, back}) {
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    return Float32Array.of(
        right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0,
        -dot(right, eye), -dot(up, eye), -dot(back, eye), 1);
}

/**
 * Producto a · b.
 * @param {ArrayLike<number>} a
 * @param {ArrayLike<number>} b
 */
export function multiply(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
        for (let r = 0; r < 4; r++) {
            for (let k = 0; k < 4; k++) out[4 * c + r] += a[4 * k + r] * b[4 * c + k];
        }
    }
    return out;
}
