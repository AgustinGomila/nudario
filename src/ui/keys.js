/** keys.js — Las flechas, para lo que se mueve con el teclado. */

/** Hacia dónde apunta cada una: x a la derecha, y hacia arriba. */
const ARROWS = Object.freeze({
    ArrowLeft: Object.freeze([-1, 0]), ArrowRight: Object.freeze([1, 0]),
    ArrowUp: Object.freeze([0, 1]), ArrowDown: Object.freeze([0, -1]),
});

/**
 * @param {string} key — de un KeyboardEvent
 * @returns {readonly number[]|null} null si no es una flecha
 */
export const arrowOf = (key) => (Object.hasOwn(ARROWS, key) ? ARROWS[key] : null);
