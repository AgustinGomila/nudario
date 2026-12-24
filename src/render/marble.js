/**
 * marble.js — Una canica que rueda por una cara de la cinta y deja pintado por donde pasó. Sin WebGL: solo arrays.
 *
 * Nunca cruza el borde. Si la cinta tiene una sola cara, después de una vuelta está del otro lado, y recién después de
 * dos vuelve a donde empezó.
 */

import {RibbonPlane, THICKNESS} from './ribbon-mesh.js';

/** Radio de la canica y de la línea que deja, respecto de medio ancho de cinta. */
const MARBLE_RADIUS = 0.6, CORNER_RADIUS = 0.42, TRAIL_RADIUS = 0.2;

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
 * Lo pintado: tramos seguidos, de un lado (de vértice a vértice) cada uno. Después de volver al comienzo no crece más.
 * @param {import('./ribbon-mesh.js').RibbonMesh} mesh — ya actualizada
 * @param {number} width — de la cinta, en lados
 * @param {number} travelled — lo que rodaron las canicas, en lados
 */
export function trailPieces(mesh, width, travelled) {
    const half = width / 2, radius = half * TRAIL_RADIUS, laps = lapsToReturn(mesh.halfTurns);
    // Apoyada, y no hundida: la mitad de la línea queda adentro de la cinta
    const over = height(half, 0, mesh.plane === RibbonPlane.CROSS);
    return Float32Array.from(mesh.lengths.flatMap((length, component) => {
        const end = Math.min(travelled, laps * length), out = [];
        let from = mesh.above(component, 0, over);
        for (let at = 0; at < end; at++) {
            const to = mesh.above(component, Math.min(at + 1, end), over);
            out.push(...from, ...to, radius, 0, component, 0);
            from = to;
        }
        return out;
    }));
}

/**
 * Del medio de la cinta al centro de lo que se apoya en ella.
 * @param {number} half — medio ancho
 * @param {number} radius — de lo que se apoya
 * @param {boolean} crossed — en cruz se apoya en las dos a la vez, en un rincón
 */
const height = (half, radius, crossed) => (crossed ? Math.SQRT2 : 1) * (half * THICKNESS + radius);
