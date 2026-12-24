/**
 * marble.js — Una canica que rueda por una cara de la cinta, y la estela que deja pintada. Sin WebGL: solo arrays.
 *
 * Nunca cruza el borde. Si la cinta tiene una sola cara, después de una vuelta está del otro lado, y recién después de
 * dos vuelve a donde empezó.
 */

import {cuts, PAINT_LIFT, paintBand} from './paint.js';
import {RibbonPlane, THICKNESS} from './ribbon-mesh.js';

/** Radio de la canica y medio ancho de su estela, respecto de medio ancho de cinta. */
const MARBLE_RADIUS = 0.6, CORNER_RADIUS = 0.42, TRAIL_WIDTH = 0.2;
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
    const half = width / 2, crossed = mesh.plane === RibbonPlane.CROSS;
    const radius = half * (crossed ? CORNER_RADIUS : MARBLE_RADIUS);
    return Float32Array.from(mesh.lengths.flatMap((_, component) => {
        const [x, y, z] = mesh.above(component, travelled, height(half, radius, crossed));
        return [x - radius, y, z, x + radius, y, z, radius, 0, component, 0];
    }));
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
    return Float32Array.from(out);
}

/**
 * Del medio de la cinta al centro de lo que se apoya en ella.
 * @param {number} half — medio ancho
 * @param {number} radius — de lo que se apoya
 * @param {boolean} crossed — en cruz se apoya en las dos a la vez, en un rincón
 */
const height = (half, radius, crossed) => (crossed ? Math.SQRT2 : 1) * (half * THICKNESS + radius);
