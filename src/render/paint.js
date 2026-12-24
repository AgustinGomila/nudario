/**
 * paint.js — Lo que se ve pintado sobre la cuerda o la cinta: franjas y flechas planas. Sin WebGL: solo arrays.
 *
 * Son triángulos apoyados en la superficie, cortados donde ella tiene sus anillos para seguirla al doblarse. Van en el
 * formato de la malla, y en el lugar del valor para la escala de color llevan su opacidad.
 */

import {SUBDIVISIONS} from './tube-mesh.js';

/** Lo que se separa de la superficie para no mezclarse con ella, en lados. */
export const PAINT_LIFT = 0.03;
/**
 * Ídem, pero solo al decidir qué tapa a qué, y respecto del radio. Cada tramo de una cinta torcida son dos triángulos,
 * que se apartan de su forma justa y taparían lo pintado a rayas. Es menos que su espesor: no se ve del otro lado.
 */
export const PAINT_FORWARD = 0.08;
/** Cada cuánto hay una flecha, en lados. */
const ARROW_SPACING = 15;
/** Medio ancho y largo de la punta, respecto del largo de la flecha; y medio ancho del palo, respecto de la punta. */
const HEAD_WIDTH = 0.27, HEAD_LENGTH = 0.5, SHAFT_WIDTH = 0.36;

/**
 * Un corte de una franja.
 * @typedef {Object} Slice
 * @property {number} at — lugar sobre la cuerda, en lados desde su primer vértice
 * @property {number} half — medio ancho, en lados
 * @property {number} strength — opacidad, 0..1
 */

/**
 * Agrega los triángulos de una franja.
 * @param {number[]} out
 * @param {import('./tube-mesh.js').TubeMesh} mesh — ya actualizada
 * @param {number} component
 * @param {import('./tube-mesh.js').Face} face
 * @param {number} lift — lo que se separa del medio de la cara, en lados
 * @param {Slice[]} slices — en orden
 */
export function paintBand(out, mesh, component, face, lift, slices) {
    const {strips} = face;
    const rows = slices.map(({at, half, strength}) => Array.from({length: strips + 1}, (_, k) => (
        [...mesh.on(component, at, face, half * (2 * k / strips - 1), lift), 0, component, strength])));
    for (let i = 1; i < rows.length; i++) {
        const [a, b] = [rows[i - 1], rows[i]];
        for (let k = 0; k < strips; k++) out.push(...a[k], ...a[k + 1], ...b[k], ...b[k], ...a[k + 1], ...b[k + 1]);
    }
}

/**
 * Los lugares donde cortar un tramo: sus puntas, y los anillos que hay entre ellas.
 * @param {number} from — en lados
 * @param {number} to — ídem, más adelante
 */
export function cuts(from, to) {
    const out = [from];
    for (let ring = Math.floor(from * SUBDIVISIONS) + 1; ring < to * SUBDIVISIONS; ring++) {
        out.push(ring / SUBDIVISIONS);
    }
    out.push(to);
    return out;
}

/**
 * Flechas repartidas a lo largo de cada cuerda, en el sentido en que se la recorre.
 * @param {import('./tube-mesh.js').TubeMesh} mesh — ya actualizada
 * @param {number} size — largo de cada una, en lados; en una cara angosta son más finas
 * @param {number[]} eye — desde dónde se mira
 */
export function paintedArrows(mesh, size, eye) {
    const out = [];
    mesh.lengths.forEach((length, component) => {
        const total = Math.max(1, Math.round(length / ARROW_SPACING));
        for (const face of mesh.faces(eye)) {
            const half = Math.min(HEAD_WIDTH * size, face.reach);
            for (let k = 0; k < total; k++) {
                const tail = (k + 0.5) * length / total - size / 2, tip = tail + size, neck = tip - HEAD_LENGTH * size;
                const slices = (from, to, halfAt) => cuts(from, to).map((at) => ({at, half: halfAt(at), strength: 1}));
                paintBand(out, mesh, component, face, PAINT_LIFT, slices(tail, neck, () => SHAFT_WIDTH * half));
                paintBand(out, mesh, component, face, PAINT_LIFT,
                    slices(neck, tip, (at) => half * (tip - at) / (tip - neck)));
            }
        }
    });
    return new Float32Array(out);
}
