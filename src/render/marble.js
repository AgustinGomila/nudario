/**
 * marble.js — Una canica que rueda por una cara de la cinta, y la estela que deja pintada; que va por adentro de la
 * cuerda; o que pasa de una cuenta a otra. Sin WebGL: solo arrays.
 *
 * En la cinta, nunca cruza el borde. Si hay una sola cara, después de una vuelta está del otro lado, y recién después
 * de dos vuelve a donde empezó.
 */

import {cuts, PAINT_LIFT, paintBand} from './paint.js';
import {RibbonPlane, THICKNESS} from './ribbon-mesh.js';
import {RopeShape} from './rope-shape.js';

/** Radio de la canica y medio ancho de su estela, respecto de medio ancho de cinta. */
const MARBLE_RADIUS = 0.6, CORNER_RADIUS = 0.42, TRAIL_WIDTH = 0.2;
/** Medio ancho de cinta desde el que ya no crece, en lados: si no, de viaje, ensanchar la cinta la acercaría. */
const FULL_SIZE = 0.9;
/** Radio de la que va por adentro, respecto del de la cuerda. */
const INNER_RADIUS = 0.7;
/** Ídem, de la que pasa por las cuentas: más grande que ellas, para taparlas. */
export const BEAD_MARBLE_RADIUS = 1.35;
/** El tramo final de la estela, donde se desvanece, en vueltas a la cuerda. */
const FADE = 0.25;

/** Vueltas a la cuerda para volver al comienzo. @param {number} halfTurns */
export const lapsToReturn = (halfTurns) => (halfTurns % 2 === 0 ? 1 : 2);

/**
 * Una canica por cuerda, en el formato de knot-pieces.js.
 * @param {import('./ribbon-mesh.js').RibbonMesh} mesh — ya actualizada
 * @param {number} width — de la cinta, en lados
 * @param {number} travelled — lo que rodaron, en lados
 */
export function marblePieces(mesh, width, travelled) {
    const radius = rollingRadius(mesh, width / 2);
    return Float32Array.from(mesh.lengths.flatMap((_, component) => (
        ball(marbleCenter(mesh, RopeShape.RIBBON, width / 2, component, travelled), radius, component))));
}

/** El medio ancho que aprovecha la canica, en lados. @param {number} half — el de la cinta, ídem */
export const roomFor = (half) => Math.min(FULL_SIZE, half);

/**
 * El radio de la que rueda por una cinta, en lados.
 * @param {import('./ribbon-mesh.js').RibbonMesh} mesh
 * @param {number} half — medio ancho de la cinta, en lados
 */
const rollingRadius = (mesh, half) => (
    roomFor(half) * (mesh.plane === RibbonPlane.CROSS ? CORNER_RADIUS : MARBLE_RADIUS));

/**
 * Dónde está el centro de la canica de una cuerda.
 * @param {import('./ribbon-mesh.js').RibbonMesh|import('./tube-mesh.js').TubeMesh} mesh — ya actualizada
 * @param {string} shape — RopeShape
 * @param {number} radius — de la cuerda, o medio ancho de la cinta, en lados
 * @param {number} component
 * @param {number} travelled — lo que avanzó, en lados
 * @returns {number[]} xyz
 */
export function marbleCenter(mesh, shape, radius, component, travelled) {
    if (shape !== RopeShape.RIBBON) return mesh.center(component, travelled);
    return mesh.above(component, travelled, marbleHeight(mesh, radius));
}

/**
 * Del medio de la cinta al centro de la canica, en lados.
 * @param {import('./ribbon-mesh.js').RibbonMesh} mesh
 * @param {number} half — medio ancho de la cinta, en lados
 */
export const marbleHeight = (mesh, half) => (
    height(half, rollingRadius(mesh, half), mesh.plane === RibbonPlane.CROSS));

/**
 * Una canica por cuerda, por adentro, en el mismo formato.
 * @param {import('./tube-mesh.js').TubeMesh} mesh — ya actualizada
 * @param {number} radius — de la cuerda, en lados
 * @param {number} travelled — lo que avanzaron, en lados
 * @param {number|null} [hidden] — la cuerda cuya canica no va
 */
export function innerMarblePieces(mesh, radius, travelled, hidden = null) {
    return Float32Array.from(mesh.lengths.flatMap((_, component) => (
        component === hidden ? [] : ball(mesh.center(component, travelled), INNER_RADIUS * radius, component))));
}

/**
 * Una canica por cuerda, por las cuentas, en el mismo formato.
 * @param {import('./tube-mesh.js').TubeMesh} mesh — ya actualizada: la curva suave que pasa por ellas
 * @param {number} radius — de las cuentas, en lados
 * @param {number} travelled — lo que avanzaron, en lados
 */
export function beadMarblePieces(mesh, radius, travelled) {
    return Float32Array.from(mesh.lengths.flatMap((_, component) => (
        ball(mesh.center(component, travelled), BEAD_MARBLE_RADIUS * radius, component))));
}

/**
 * La estela. Si la canica vuelve por el otro lado, dura una vuelta entera y se desvanece en el tramo siguiente: así se
 * ve que debajo de ella, del otro lado, ya había pasado. Si vuelve por el mismo, se termina justo antes de alcanzarla.
 * @param {import('./ribbon-mesh.js').RibbonMesh} mesh — ya actualizada
 * @param {number} width — de la cinta, en lados
 * @param {number} travelled — lo que rodaron las canicas, en lados
 * @returns {Float32Array} en el formato de paint.js
 */
export function paintedTrail(mesh, width, travelled) {
    const half = width / 2, crossed = mesh.plane === RibbonPlane.CROSS, reach = half * TRAIL_WIDTH, out = [];
    // En un rincón va de una cinta a la otra
    const lift = height(half, crossed ? reach / Math.SQRT2 : 0, crossed) + PAINT_LIFT;
    mesh.lengths.forEach((length, component) => {
        const longest = (lapsToReturn(mesh.halfTurns) === 1 ? 1 : 1 + FADE) * length;
        const slices = cuts(Math.max(0, travelled - longest), travelled).map((at) => ({
            at, half: reach, strength: Math.min(1, (longest - travelled + at) / (FADE * length)),
        }));
        paintBand(out, mesh, component, mesh.track, lift, slices);
    });
    return new Float32Array(out);
}

/**
 * Una bolita como pieza de knot-pieces.js.
 * @param {number[]} center — xyz
 * @param {number} radius
 * @param {number} component
 */
const ball = ([x, y, z], radius, component) => [x - radius, y, z, x + radius, y, z, radius, 0, component, 0];

/**
 * Del medio de la cinta al centro de lo que se apoya en ella.
 * @param {number} half — medio ancho
 * @param {number} radius — de lo que se apoya
 * @param {boolean} crossed — en cruz se apoya en las dos a la vez, en un rincón
 */
const height = (half, radius, crossed) => (crossed ? Math.SQRT2 : 1) * (half * THICKNESS + radius);
