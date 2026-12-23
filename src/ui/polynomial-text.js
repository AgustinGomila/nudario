/** polynomial-text.js — Un polinomio como texto: [1, −3, 1] → "1 − 3t + t²". */

import {MINUS} from './strings.js';

const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/** @param {number[]} coefficients — desde t⁰ */
export function polynomialText(coefficients) {
    const terms = coefficients.map((c, k) => ({c, k})).filter(({c}) => c !== 0);
    if (terms.length === 0) return '0';
    return terms.map(({c, k}, i) => {
        const size = Math.abs(c);
        const sign = i === 0 ? (c < 0 ? MINUS : '') : c < 0 ? ` ${MINUS} ` : ' + ';
        return sign + (size !== 1 || k === 0 ? size : '') + variable(k);
    }).join('');
}

/**
 * La potencia de t, sin coeficiente.
 * @param {number} exponent
 */
function variable(exponent) {
    if (exponent === 0) return '';
    return exponent === 1 ? 't' : `t${[...String(exponent)].map((d) => SUPERSCRIPTS[d]).join('')}`;
}
