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

import {finish} from '../gradual.js';
import {simplestView} from './crossings.js';
import {arcRelations} from './diagram.js';

/** 2²⁶ − 5: los productos entran exactos en un double, y los coeficientes de acá son chicos. */
const PRIME = 67108859;

/**
 * @param {import('../knots/knot.js').Knot} knot
 * @returns {number[]} coeficientes desde t⁰, sin ceros en las puntas y con el primero
 *   positivo; [] es el polinomio 0 (enlaces separables, entre otros)
 */
export function alexanderPolynomial(knot) {
    return alexanderOf(knot, simplestView(knot).crossings);
}

/**
 * Ídem, de una vista ya elegida.
 * @param {{components: Object[]}} knot — un Knot, o solo sus cuerdas: la forma no hace falta
 * @param {import('./crossings.js').Crossing[]} crossings
 */
export function alexanderOf(knot, crossings) {
    return finish(gradualAlexander(knot, crossings));
}

/**
 * Ídem, para repartirla entre cuadros: con 60 cruces son 60 determinantes, y más de 10 ms.
 * @param {{components: Object[]}} knot
 * @param {import('./crossings.js').Crossing[]} crossings
 * @returns {Generator<undefined, number[]>}
 */
export function* gradualAlexander(knot, crossings) {
    const {relations, arcCount} = arcRelations(knot, crossings);
    return normalize(yield* gradualFox(relations, arcCount));
}

/** Determinante del nudo: |Δ(−1)|. @param {number[]} polynomial */
export const knotDeterminant = (polynomial) => Math.abs(polynomialAt(polynomial, -1));

/**
 * Cuánto vale un polinomio en un número.
 * @param {number[]} polynomial — coeficientes desde t⁰
 * @param {number} t
 */
export function polynomialAt(polynomial, t) {
    return polynomial.reduceRight((sum, coefficient) => sum * t + coefficient, 0);
}

/**
 * Determinante de la matriz de Fox sin la última fila ni la última columna.
 * @param {ReturnType<typeof arcRelations>['relations']} relations
 * @param {number} arcCount
 * @returns {number[]} coeficientes desde t⁰, con ceros en las puntas; todos cero o vacío es el polinomio 0
 */
export function foxDeterminant(relations, arcCount) {
    return finish(gradualFox(relations, arcCount));
}

/**
 * Ídem, de a un valor de t por vez.
 * @param {ReturnType<typeof arcRelations>['relations']} relations
 * @param {number} arcCount
 * @returns {Generator<undefined, number[]>}
 */
function* gradualFox(relations, arcCount) {
    if (arcCount === 1) return [1];
    // Una componente siempre por encima se puede separar del resto
    if (arcCount > relations.length) return [];
    const size = relations.length - 1, values = [];
    // Grado ≤ size: size + 1 valores alcanzan
    for (let t = 0; t <= size; t++) {
        values.push(determinant(alexanderMatrix(relations, size, t), size));
        yield;
    }
    // De residuos a enteros con signo
    return interpolate(values).map((c) => (c > PRIME / 2 ? c - PRIME : c));
}

/**
 * Matriz de Fox evaluada en `t`, módulo PRIME, sin la última fila ni la última columna.
 * @param {ReturnType<typeof arcRelations>['relations']} relations
 * @param {number} size — filas y columnas
 * @param {number} t
 */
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

/**
 * Eliminación gaussiana módulo PRIME.
 * @param {Float64Array[]} m — por filas; se modifica
 * @param {number} size — filas y columnas
 */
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

/**
 * Coeficientes del polinomio que vale values[t] en t = 0, 1, 2… (Newton, módulo PRIME).
 * @param {number[]} values — residuos módulo PRIME
 */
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

/** Quita el factor ±tᵏ, que depende de la proyección. @param {number[]} coefficients */
export function normalize(coefficients) {
    const first = coefficients.findIndex((c) => c !== 0);
    if (first < 0) return [];
    const trimmed = coefficients.slice(first, coefficients.findLastIndex((c) => c !== 0) + 1);
    return trimmed[0] < 0 ? trimmed.map((c) => 0 - c) : trimmed;
}

/**
 * Resto no negativo módulo PRIME.
 * @param {number} v
 */
function mod(v) {
    const r = v % PRIME;
    return r < 0 ? r + PRIME : r;
}

/**
 * Potencia módulo PRIME.
 * @param {number} base
 * @param {number} exponent — entero, no negativo
 */
function power(base, exponent) {
    let result = 1;
    for (let b = base, e = exponent; e > 0; e = Math.floor(e / 2), b = b * b % PRIME) {
        if (e % 2) result = result * b % PRIME;
    }
    return result;
}
