/** polynomial-text.js — Polinomios como texto: [1, −3, 1] → "1 − 3t + t²". */

import {MINUS} from './strings.js';

const SUPERSCRIPTS = Object.freeze({...'⁰¹²³⁴⁵⁶⁷⁸⁹', '-': '⁻'});

/** @param {number[]} coefficients — desde t⁰ */
export function polynomialText(coefficients) {
    return sumText(coefficients.map((c, k) => ({c, k})));
}

/**
 * Con exponentes negativos. En los enlaces de una cantidad par de cuerdas son mitades, y se escribe con s = √t.
 * @param {import('../core/topology/jones.js').Jones} jones
 */
export function jonesText({lowest, coefficients}) {
    if (lowest % 2 === 0) return sumText(coefficients.map((c, k) => ({c, k: lowest / 2 + k})));
    return `${sumText(coefficients.map((c, k) => ({c, k: lowest + 2 * k})), 's')}, con s = √t`;
}

/**
 * @param {{c: number, k: number}[]} all — coeficiente y exponente de cada término
 * @param {string} [letter] — la variable
 */
function sumText(all, letter = 't') {
    const terms = all.filter(({c}) => c !== 0);
    if (terms.length === 0) return '0';
    return terms.map(({c, k}, i) => {
        const size = Math.abs(c);
        const sign = i === 0 ? (c < 0 ? MINUS : '') : c < 0 ? ` ${MINUS} ` : ' + ';
        return sign + (size !== 1 || k === 0 ? size : '') + power(letter, k);
    }).join('');
}

/**
 * Una potencia, sin coeficiente.
 * @param {string} letter
 * @param {number} exponent — entero
 */
function power(letter, exponent) {
    if (exponent === 0) return '';
    return exponent === 1 ? letter : letter + [...String(exponent)].map((character) => SUPERSCRIPTS[character]).join('');
}
