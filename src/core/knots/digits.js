/** digits.js — Números en letra chica: el orden y las cuerdas en un símbolo, el número de un arco, un exponente. */

const SUBSCRIPTS = Object.freeze({...'₀₁₂₃₄₅₆₇₈₉', '-': '₋'});
const SUPERSCRIPTS = Object.freeze({...'⁰¹²³⁴⁵⁶⁷⁸⁹', '-': '⁻'});

/** @param {number} n — entero @param {Readonly<Record<string, string>>} glyphs */
const write = (n, glyphs) => [...String(n)].map((character) => glyphs[character]).join('');

/** @param {number} n — entero */
export const subscript = (n) => write(n, SUBSCRIPTS);

/** @param {number} n — entero */
export const superscript = (n) => write(n, SUPERSCRIPTS);
