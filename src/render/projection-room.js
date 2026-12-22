/**
 * ProjectionRoom — Tres paredes detrás del nudo, una por eje, con su diagrama en cada una.
 *
 * Cada pared se pone del lado opuesto a la cámara, así nunca tapa el nudo, y muestra lo que vería
 * alguien parado en la habitación mirándola de frente: arriba queda la hebra más lejana a la
 * pared. Sin WebGL: solo geometría.
 */

import {signedCrossings} from '../core/topology/crossings.js';
import {buildDiagram} from '../core/topology/diagram.js';
import {ArcPainter} from './arc-painter.js';

export const AXES = Object.freeze(['x', 'y', 'z']);

/** Media habitación, en radios del nudo, y cuánto del camino hacia ese tamaño hace por cuadro. */
const SIZE = 1.55;
const FOLLOW = 0.08;
/** El nudo nunca toca una pared, aunque crezca de golpe. */
const MIN_SIZE = 1.1;
/** Media habitación → radio a encuadrar para que se vean las paredes. */
const VIEW_RADIUS = 1.65;
/** Una pared vista casi de canto se desvanece: ahí es donde cambia de lado. */
const FADE_RANGE = Object.freeze([0.03, 0.2]);
/** Posición de las etiquetas, en medias habitaciones. */
const LABEL_AT = 0.86;

/** Ancho del trazo respecto del tubo, y luz entre un arco cortado y la hebra que lo tapa. */
const LINE_WIDTH = 0.9;
const GAP = 0.45;

export class ProjectionRoom {
    constructor() {
        this.halfSize = 1;
        this.lineRadius = 0;
        /**
         * `coloring`: color de cada arco, 0..2; null si no se pidió o no hay ninguno con más de un color.
         * `signs`: los cruces a marcar y su suma; null si no se pidieron.
         * @type {{axis: number, side: 1|-1, fade: number, diagram: ReturnType<typeof buildDiagram>,
         *   coloring: number[]|null, signs: ReturnType<typeof signedCrossings>|null}[]}
         */
        this.walls = [];
        this._painters = AXES.map(() => new ArcPainter());
    }

    /** Radio que tiene que encuadrar la cámara. */
    get viewRadius() {
        return VIEW_RADIUS * this.halfSize;
    }

    /** Ajusta el tamaño al nudo. */
    fit(knotRadius, immediate = false) {
        this.halfSize += (immediate ? 1 : FOLLOW) * (SIZE * knotRadius - this.halfSize);
        this.halfSize = Math.max(this.halfSize, MIN_SIZE * knotRadius);
    }

    /**
     * Rehace las paredes para esta vista.
     * @param {import('../core/knots/knot.js').Knot} knot
     * @param {import('./orbit-camera.js').OrbitCamera} camera
     * @param {number} tubeRadius
     * @param {{colorArcs?: boolean, signs?: boolean}} [show] — coloreo con tres colores; signos de los cruces
     */
    update(knot, camera, tubeRadius, {colorArcs = false, signs = false} = {}) {
        this.lineRadius = LINE_WIDTH * tubeRadius;
        const {back} = camera.basis;
        this.walls = AXES.map((_, axis) => {
            const side = back[axis] < 0 ? -1 : 1;
            const direction = [0, 0, 0];
            direction[axis] = side;
            // Medio trazo de cada hebra, más la luz
            const diagram = buildDiagram(knot, direction, 2 * this.lineRadius + GAP);
            return {
                axis, side, diagram, fade: smoothstep(...FADE_RANGE, Math.abs(back[axis])),
                coloring: colorArcs ? this._painters[axis].paint(knot, diagram) : null,
                signs: signs ? signedCrossings(diagram.crossings, knot.components.length) : null,
            };
        });
    }

    /** Dónde va la etiqueta de una pared: la esquina que da hacia la cámara. */
    labelPoint(wall) {
        const point = this.walls.map(({side}) => side * LABEL_AT * this.halfSize);
        point[wall.axis] = -wall.side * this.halfSize;
        return point;
    }
}

function smoothstep(from, to, v) {
    const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
    return t * t * (3 - 2 * t);
}
