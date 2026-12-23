/** string-parts.js — Lo que comparten los textos de todos los idiomas. */

/** El menos tipográfico: del ancho del +. */
export const MINUS = '−';

/** Milímetros entre hebras: con menos, una impresora común las puede unir (es el ancho habitual de su boquilla). */
export const PRINTABLE_GAP = 0.4;

/**
 * Entero con su signo.
 * @param {number} n
 */
export const signed = (n) => (n > 0 ? `+${n}` : String(n).replace('-', MINUS));

/**
 * Cantidad con su nombre.
 * @param {number} n
 * @param {string} one
 * @param {string} many
 */
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
