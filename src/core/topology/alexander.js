/**
 * alexander.js — Polinomio de Alexander (de una variable) de un nudo o enlace.
 *
 * Es un invariante: mientras la cuerda no se atraviese, no cambia. No distingue todos los
 * nudos, pero si cambia, el nudo se rompió seguro.
 *
 * Cálculo: cada cruce de una proyección da una relación entre los arcos que se tocan (cálculo
 * de Fox). El polinomio es el determinante de esa matriz sin una fila ni una columna. Se evalúa
 * en varios valores de t y se interpola, todo módulo un primo: es exacto y rápido, sin álgebra
 * de polinomios.
 */

import {simplestCrossings} from './crossings.js';
import {arcRelations} from './diagram.js';

/** 2²⁶ − 5: los productos entran exactos en un double, y los coeficientes de acá son chicos. */
const PRIME = 67108859;

/**
 * @param {import('../knots/knot.js').Knot} knot
 * @returns {number[]} coeficientes desde t⁰, sin ceros en las puntas y con el primero
 *   positivo; [] es el polinomio 0 (enlaces separables, entre otros)
 */
export function alexanderPolynomial(knot) {
    return fromCrossings(knot, simplestCrossings(knot));
}

/** Determinante del nudo: |Δ(−1)|. @param {number[]} polynomial */
export function knotDeterminant(polynomial) {
    return Math.abs(polynomial.reduce((sum, c, k) => sum + (k % 2 ? -c : c), 0));
}

function fromCrossings(knot, crossings) {
    const {relations, arcCount} = arcRelations(knot, crossings);
    if (arcCount === 1) return [1];
    // Una componente siempre por encima se puede separar del resto
    if (arcCount > crossings.length) return [];
    const size = crossings.length - 1;
    // Grado ≤ size: size + 1 valores alcanzan
    const values = Array.from({length: size + 1}, (_, t) => determinant(alexanderMatrix(relations, size, t), size));
    return normalize(interpolate(values));
}

function alexanderMatrix(relations, size, t) {
    const matrix = Array.from({length: size}, () => new Float64Array(size));
    const add = (row, column, value) => {
        if (column < size) matrix[row][column] = mod(matrix[row][column] + value);
    };
    for (let row = 0; row < size; row++) {
        const {sign, over, incoming, outgoing} = relations[row];
        add(row, over, 1 - t);
        add(row, sign > 0 ? incoming : outgoing, t);
        add(row, sign > 0 ? outgoing : incoming, -1);
    }
    return matrix;
}

/** Eliminación gaussiana módulo PRIME. */
function determinant(m, size) {
    let det = 1;
    for (let c = 0; c < size; c++) {
        const pivot = m.findIndex((row, r) => r >= c && row[c] !== 0);
        if (pivot < 0) return 0;
        if (pivot !== c) {
            [m[pivot], m[c]] = [m[c], m[pivot]];
            det = mod(-det);
        }
        det = det * m[c][c] % PRIME;
        const inverse = power(m[c][c], PRIME - 2);
        for (let r = c + 1; r < size; r++) {
            if (m[r][c] === 0) continue;
            const factor = m[r][c] * inverse % PRIME;
            for (let k = c; k < size; k++) m[r][k] = mod(m[r][k] - factor * m[c][k] % PRIME);
        }
    }
    return det;
}

/** Coeficientes del polinomio que vale values[t] en t = 0, 1, 2… (Newton, módulo PRIME). */
function interpolate(values) {
    const n = values.length, divided = values.slice();
    for (let order = 1; order < n; order++) {
        const inverse = power(order, PRIME - 2);
        for (let i = n - 1; i >= order; i--) divided[i] = mod(divided[i] - divided[i - 1]) * inverse % PRIME;
    }
    let result = [];
    for (let i = n - 1; i >= 0; i--) {
        // result · (t − i) + divided[i]
        const next = [0, ...result];
        result.forEach((c, k) => {
            next[k] = mod(next[k] - c * i % PRIME);
        });
        next[0] = mod(next[0] + divided[i]);
        result = next;
    }
    return result;
}

/** Vuelve a enteros con signo y quita el factor ±tᵏ, que depende de la proyección. */
function normalize(coefficients) {
    const signed = coefficients.map((c) => (c > PRIME / 2 ? c - PRIME : c));
    const first = signed.findIndex((c) => c !== 0);
    if (first < 0) return [];
    const last = signed.findLastIndex((c) => c !== 0);
    const trimmed = signed.slice(first, last + 1);
    return trimmed[0] < 0 ? trimmed.map((c) => 0 - c) : trimmed;
}

function mod(v) {
    const r = v % PRIME;
    return r < 0 ? r + PRIME : r;
}

function power(base, exponent) {
    let result = 1;
    for (let b = base, e = exponent; e > 0; e = Math.floor(e / 2), b = b * b % PRIME) {
        if (e % 2) result = result * b % PRIME;
    }
    return result;
}
