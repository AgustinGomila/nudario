/** vertex-layout.js — Cómo se reparten los floats de un vértice entre sus atributos. Sin WebGL. */

/**
 * Floats que ocupa cada vértice.
 * @param {readonly number[]} sizes — floats de cada atributo
 */
export const floatsOf = (sizes) => sizes.reduce((sum, size) => sum + size, 0);
