/**
 * ProjectionRoom — Tres paredes detrás del nudo, una por eje, con su diagrama en cada una.
 *
 * Cada pared se pone del lado opuesto a la cámara, así nunca tapa el nudo, y muestra lo que vería
 * alguien parado en la habitación mirándola de frente: arriba queda la hebra más lejana a la
 * pared. Sin WebGL: solo geometría.
 */

import {smoothPoint} from '../core/geometry/curves.js';
import {axisVector} from '../core/geometry/vectors.js';
import {signedCrossings} from '../core/topology/crossings.js';
import {buildDiagram} from '../core/topology/diagram.js';
import {ReidemeisterTracker} from '../core/topology/reidemeister.js';
import {ArcPainter} from './arc-painter.js';

/** @enum {string} */
export const Axis = Object.freeze({X: 'x', Y: 'y', Z: 'z'});
/** En el orden de las coordenadas. */
export const AXES = Object.freeze(Object.values(Axis));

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

/**
 * Medio ancho del trazo, y luz entre un arco cortado y la hebra que lo tapa, en medias habitaciones. No dependen del
 * grosor de la cuerda: con una gruesa los pasos por detrás se taparían, y el nudo tiene que destacarse de sus sombras.
 */
const LINE = 0.011, GAP = 0.014;

export class ProjectionRoom {
    constructor() {
        this.halfSize = 1;
        /**
         * `coloring`: color de cada arco, 0..2; null si no se pidió o no hay ninguno con más de un color.
         * `signs`: los cruces a marcar y su suma; null si no se pidieron.
         * `moves`: movimientos de Reidemeister desde el cuadro anterior; vacío si no se pidieron.
         * @type {{axis: number, side: 1|-1, fade: number, diagram: ReturnType<typeof buildDiagram>,
         *   coloring: number[]|null, signs: ReturnType<typeof signedCrossings>|null,
         *   moves: import('../core/topology/reidemeister.js').Move[]}[]}
         */
        this.walls = [];
        this._painters = AXES.map(() => new ArcPainter());
        // Siempre desde el lado positivo: que la pared cambie de lado no es un movimiento
        this._trackers = AXES.map((_, axis) => new ReidemeisterTracker(axisVector(axis)));
    }

    /** Medio ancho del trazo de los diagramas. */
    get lineRadius() {
        return LINE * this.halfSize;
    }

    /** Radio que tiene que encuadrar la cámara. */
    get viewRadius() {
        return VIEW_RADIUS * this.halfSize;
    }

    /**
     * Ajusta el tamaño al nudo.
     * @param {number} knotRadius
     * @param {boolean} [immediate] — de una vez, y no de a poco
     */
    fit(knotRadius, immediate = false) {
        this.halfSize += (immediate ? 1 : FOLLOW) * (SIZE * knotRadius - this.halfSize);
        this.halfSize = Math.max(this.halfSize, MIN_SIZE * knotRadius);
    }

    /**
     * Ajusta el tamaño a un nudo que está sobre el piso, y no en el centro. El piso es la pared de abajo.
     * @param {import('../core/knots/knot.js').Knot} knot
     * @param {boolean} follow — si no, solo crece cuando el nudo llega a una pared
     * @param {boolean} [anchored] — tiene puntos fijos: no sube ni baja con el piso, que entonces queda quieto
     */
    fitStanding(knot, follow, anchored = false) {
        const {positions: p} = knot;
        let across = 0, top = -Infinity, bottom = Infinity;
        for (let a = 0; a < p.length; a += 3) {
            across = Math.max(across, Math.abs(p[a]), Math.abs(p[a + 2]));
            top = Math.max(top, p[a + 1]);
            bottom = Math.min(bottom, p[a + 1]);
        }
        if (anchored) {
            this.halfSize = Math.max(this.halfSize, MIN_SIZE * across, MIN_SIZE * top, -bottom);
            return;
        }
        // El nudo sube y baja con el piso: lo que no cambia es su altura sobre él
        const height = top + this.halfSize;
        if (follow) this.halfSize += FOLLOW * (SIZE * knot.radius(knot.middle) - this.halfSize);
        this.halfSize = Math.max(this.halfSize, MIN_SIZE * across, height / (1 + 1 / MIN_SIZE));
    }

    /**
     * Deja solo el piso, sin diagrama.
     * @param {import('./orbit-camera.js').OrbitCamera} camera
     */
    showFloor(camera) {
        this.forgetMoves();
        this.walls = [{
            axis: AXES.indexOf(Axis.Y), side: 1, diagram: {arcs: [], crossings: []},
            fade: smoothstep(...FADE_RANGE, camera.basis.back[1]), coloring: null, signs: null, moves: [],
        }];
    }

    /**
     * Rehace las paredes para esta vista.
     * @param {import('../core/knots/knot.js').Knot} knot
     * @param {import('./orbit-camera.js').OrbitCamera} camera
     * @param {{colorArcs?: boolean, signs?: boolean, moves?: boolean}} [show] — coloreo con tres colores; signos de
     *   los cruces; movimientos de Reidemeister
     */
    update(knot, camera, {colorArcs = false, signs = false, moves = false} = {}) {
        const {back} = camera.basis, cut = 2 * this.lineRadius + GAP * this.halfSize;
        if (!moves) this.forgetMoves();
        this.walls = AXES.map((_, axis) => {
            const side = back[axis] < 0 ? -1 : 1;
            // Medio trazo de cada hebra, más la luz
            const diagram = buildDiagram(knot, axisVector(axis, side), cut);
            return {
                axis, side, diagram, fade: smoothstep(...FADE_RANGE, Math.abs(back[axis])),
                coloring: colorArcs ? this._painters[axis].paint(knot, diagram) : null,
                signs: signs ? signedCrossings(diagram.crossings, knot.components.length) : null,
                moves: moves ? this._trackers[axis].update(knot) : [],
            };
        });
    }

    /** Lo que pase hasta el próximo update() no cuenta como movimiento. */
    forgetMoves() {
        for (const tracker of this._trackers) tracker.forget();
    }

    /**
     * Lugar sobre una pared de un punto de la cuerda (vértice + fracción).
     * @param {ProjectionRoom['walls'][number]} wall
     * @param {import('../core/knots/knot.js').Knot} knot
     * @param {number} at
     */
    wallPoint(wall, knot, at) {
        const point = [0, 0, 0], vertex = Math.floor(at);
        smoothPoint(knot, vertex, at - vertex, point);
        point[wall.axis] = -wall.side * this.halfSize;
        return point;
    }

    /**
     * Dónde va la etiqueta de una pared: la esquina que da hacia la cámara.
     * @param {ProjectionRoom['walls'][number]} wall
     */
    labelPoint(wall) {
        const point = this.walls.map(({side}) => side * LABEL_AT * this.halfSize);
        point[wall.axis] = -wall.side * this.halfSize;
        return point;
    }
}

/**
 * De 0 a 1 entre dos valores, con entrada y salida suaves.
 * @param {number} from
 * @param {number} to
 * @param {number} v
 */
function smoothstep(from, to, v) {
    const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
    return t * t * (3 - 2 * t);
}
