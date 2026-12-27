/**
 * ProjectionRoom — Tres paredes detrás del nudo, una por eje, con su diagrama en cada una.
 *
 * Cada pared se pone del lado opuesto a la cámara, así nunca tapa el nudo, y muestra lo que vería
 * alguien parado en la habitación mirándola de frente: arriba queda la hebra más lejana a la
 * pared. Sin WebGL: solo geometría.
 */

import {smoothPoint, wrap} from '../core/geometry/curves.js';
import {axisVector, cross, dot, planeAxes} from '../core/geometry/vectors.js';
import {approach} from '../core/pace.js';
import {findCrossings, NearbySides, signedCrossings} from '../core/topology/crossings.js';
import {buildDiagram} from '../core/topology/diagram.js';
import {EquilibriumFollower, fromBehind} from '../core/topology/equilibrium.js';
import {ReidemeisterTracker} from '../core/topology/reidemeister.js';
import {ArcPainter} from './arc-painter.js';

/** @enum {string} */
export const Axis = Object.freeze({X: 'x', Y: 'y', Z: 'z'});
/** En el orden de las coordenadas. */
export const AXES = Object.freeze(Object.values(Axis));

/** Media habitación, en radios del nudo recién cargado. */
const SIZE = 1.55;
/**
 * También según la cuerda, en radios del círculo que se puede armar con ella. Un nudo de verdad, ya acomodado, mide
 * cerca de la mitad de ese círculo; lo que se puede deshacer tiene que entrar abierto.
 */
const KNOTTED = 0.5 * SIZE, UNKNOTTED = 1.05;
/** En 4D no hay paredes que lo frenen: media habitación, como mínimo, en radios de lo que se ve. */
const MIN_SIZE = 1.1;
/** Cuánto del camino hacia otro tamaño hace por cuadro. */
const FOLLOW = 0.08;
/** Media habitación → radio a encuadrar para que se vean las paredes, y para que se vea solo el nudo. */
const VIEW_RADIUS = 1.65, KNOT_VIEW_RADIUS = 0.77;
/** Una pared vista casi de canto se desvanece: ahí es donde cambia de lado. */
const FADE_RANGE = Object.freeze([0.03, 0.2]);
/** Posición de las etiquetas que van de frente, en medias habitaciones. */
const LABEL_AT = 0.86;
/** En las escritas sobre la pared, lo que mide un píxel del texto y lo que las separa de los bordes, ídem. */
const LABEL_PIXEL = 0.0075, LABEL_MARGIN = 0.06;
/** En el piso, cuántas veces más de frente tiene que quedar el otro borde para escribir sobre él: si no, titilaría. */
const TURN_LABEL = 1.25;
/** Lo más corto que puede ser un arco para llevar su número, en medias habitaciones. */
const NUMBERED_ARC = 0.12;

/**
 * Medio ancho del trazo, y luz entre un arco cortado y la hebra que lo tapa, en medias habitaciones. No dependen del
 * grosor de la cuerda: con una gruesa los pasos por detrás se taparían, y el nudo tiene que destacarse de sus sombras.
 */
const LINE = 0.011, GAP = 0.014;

/**
 * Una hoja apoyada en una pared, para escribir en ella.
 * @typedef {Object} Sheet
 * @property {number[]} origin — la esquina de la que cuelga el texto, xyz
 * @property {number[]} across — lo que avanza un píxel del texto hacia la derecha, xyz
 * @property {number[]} down — ídem, hacia abajo
 * @property {boolean} fromRight — el texto termina en `origin`, y no empieza
 * @property {boolean} fromBottom — queda arriba de `origin`, y no abajo
 */

export class ProjectionRoom {
    constructor() {
        this.halfSize = 1;
        this._size = 1;
        /**
         * `coloring`: color de cada arco, 0..2; null si no se pidió o no hay ninguno con más de un color.
         * `signs`: los cruces a marcar y su suma; null si no se pidieron.
         * `numbers`: el número de cada arco, módulo N; null si no se pidieron o no los hay. `broken`: cuántos cruces
         *   no cumplen, mientras busca otro equilibrio. `gaveUp`: no lo encontró solo.
         * `moves`: movimientos de Reidemeister desde el cuadro anterior; vacío si no se pidieron.
         * @type {{axis: number, side: 1|-1, fade: number, diagram: ReturnType<typeof buildDiagram>,
         *   coloring: number[]|null,
         *   numbers: {values: number[], modulus: number, broken: number, gaveUp: boolean}|null,
         *   signs: ReturnType<typeof signedCrossings>|null,
         *   moves: import('../core/topology/reidemeister.js').Move[]}[]}
         */
        this.walls = [];
        /** En el piso, a lo largo de qué eje va el texto. */
        this._floorAxis = AXES.indexOf(Axis.X);
        this._nearby = AXES.map((_, axis) => new NearbySides(axisVector(axis)));
        this._painters = AXES.map(() => new ArcPainter());
        // Siempre desde el lado positivo: que la pared cambie de lado no es un movimiento
        this._trackers = AXES.map((_, axis) => new ReidemeisterTracker(axisVector(axis)));
        // Ídem, y además siguen lo que se ve desde el otro lado
        this._followers = AXES.map((_, axis) => new EquilibriumFollower(axisVector(axis)));
    }

    /** Medio ancho del trazo de los diagramas. */
    get lineRadius() {
        return LINE * this.halfSize;
    }

    /** Radio que tiene que encuadrar la cámara. @param {boolean} walls — se ven las paredes, o el piso */
    viewRadius(walls) {
        return (walls ? VIEW_RADIUS : KNOT_VIEW_RADIUS) * this.halfSize;
    }

    /**
     * Elige el tamaño para un nudo. No depende de la forma que tome después: es la referencia para ver que lo que
     * cambia es el nudo, y no el lugar.
     * @param {import('../core/knots/knot.js').Knot} knot — recién cargado, o recién cambiado
     * @param {boolean} unknotted — sus cuerdas pueden quedar como círculos
     * @param {number} [least] — lo mínimo: el tamaño que ya tenía, si el nudo sale de otro
     */
    measure(knot, unknotted, least = 0) {
        const round = Math.max(...knot.components.map(({count}) => count)) / (2 * Math.PI);
        this._size = Math.max(least, SIZE * knot.radius(knot.middle), (unknotted ? UNKNOTTED : KNOTTED) * round);
    }

    /** El elegido por measure(). */
    get size() {
        return this._size;
    }

    /**
     * Va hacia el tamaño elegido, o hacia uno mayor si lo que se ve en 4D no entra.
     * @param {number} shownRadius — en 4D, el de lo que se ve; si no, 0
     * @param {boolean} [immediate] — de una vez, y no de a poco
     * @param {number} [frames] — cuántos cuadros de 1/60 s pasaron
     */
    fit(shownRadius, immediate = false, frames = 1) {
        const least = MIN_SIZE * shownRadius;
        this.halfSize += (immediate ? 1 : approach(FOLLOW, frames)) * (Math.max(this._size, least) - this.halfSize);
        this.halfSize = Math.max(this.halfSize, least);
    }

    /**
     * Deja solo el piso, sin diagrama.
     * @param {import('./camera.js').Camera} camera
     */
    showFloor(camera) {
        this.forgetMoves();
        this.walls = [{
            axis: AXES.indexOf(Axis.Y), side: 1, diagram: {arcs: [], crossings: []},
            fade: smoothstep(...FADE_RANGE, camera.basis.back[1]), coloring: null, numbers: null, signs: null,
            moves: [],
        }];
    }

    /**
     * Rehace las paredes para esta vista.
     * @param {import('../core/knots/knot.js').Knot} knot
     * @param {import('./camera.js').Camera} camera
     * @param {{colorArcs?: boolean, signs?: boolean, moves?: boolean, modulus?: number|null,
     *   passing?: boolean}} [show] — coloreo con tres colores; signos de los cruces; movimientos de Reidemeister; N de
     *   los números en equilibrio, o null; una hebra atraviesa a otra, y los números quedan como estaban
     */
    update(knot, camera, {colorArcs = false, signs = false, moves = false, modulus = null, passing = false} = {}) {
        const {back} = camera.basis, cut = 2 * this.lineRadius + GAP * this.halfSize;
        if (!moves) this.forgetMoves();
        const isNumbered = modulus !== null || passing;
        if (!isNumbered) this.forgetNumbers();
        this.walls = AXES.map((_, axis) => {
            const side = back[axis] < 0 ? -1 : 1;
            // Medio trazo de cada hebra, más la luz
            const diagram = buildDiagram(knot, axisVector(axis, side), cut, this._nearby[axis].of(knot));
            return {
                axis, side, diagram, fade: smoothstep(...FADE_RANGE, Math.abs(back[axis])),
                coloring: colorArcs ? this._painters[axis].paint(knot, diagram) : null,
                numbers: isNumbered
                    ? this._numbersOf(knot, axis, side, diagram.crossings, passing ? null : modulus) : null,
                signs: signs ? signedCrossings(diagram.crossings, knot.components.length) : null,
                moves: moves ? this._trackers[axis].update(knot) : [],
            };
        });
    }

    /**
     * Los números de una pared.
     * @param {import('../core/knots/knot.js').Knot} knot
     * @param {number} axis
     * @param {1|-1} side — desde dónde se la mira
     * @param {import('../core/topology/crossings.js').Crossing[]} crossings — desde ese lado
     * @param {number|null} modulus — null mientras una hebra atraviesa a otra
     */
    _numbersOf(knot, axis, side, crossings, modulus) {
        const follower = this._followers[axis], fromFront = side > 0 ? crossings : crossings.map(fromBehind);
        const sides = modulus === null ? follower.pass(knot, fromFront) : follower.follow(knot, modulus, fromFront);
        const face = side > 0 ? 'front' : 'back', values = sides[face], search = follower.search?.[face];
        return values && {
            values, modulus: follower.modulus, broken: search?.broken ?? 0, gaveUp: search?.gaveUp ?? false,
        };
    }

    /**
     * Lleva los números hasta donde está el nudo, sin rehacer las paredes: para cuando se mueve varias veces por
     * cuadro.
     * @param {import('../core/knots/knot.js').Knot} knot
     * @param {number} modulus
     */
    followNumbers(knot, modulus) {
        this._followers.forEach((follower, axis) => follower.follow(knot, modulus,
            findCrossings(knot, axisVector(axis), this._nearby[axis].of(knot))));
    }

    /** Las paredes tienen números, o los tenían al empezar a cambiar un cruce. */
    get hasNumbers() {
        return this._followers.some(({isFollowing}) => isFollowing);
    }

    /** Después de cambiar un cruce, en alguna de las paredes que se ven los números todavía no dan. */
    get isSearching() {
        return this.walls.some(({numbers}) => numbers?.broken > 0);
    }

    /**
     * Sigue buscando otro equilibrio en las paredes que se ven. Se ve en el próximo update().
     * @param {number} seconds — cuánto tiempo pasó; con Infinity, termina
     */
    searchNumbers(seconds) {
        for (const {axis, side} of this.walls) {
            this._followers[axis].search?.[side > 0 ? 'front' : 'back'].advance(seconds);
        }
    }

    /** Los próximos números son nuevos. */
    forgetNumbers() {
        for (const follower of this._followers) follower.forget();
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
     * Dónde va el número de cada arco de una pared: en la mitad. Los arcos más chicos que el número no lo llevan.
     * @param {ProjectionRoom['walls'][number]} wall — con números
     * @param {import('../core/knots/knot.js').Knot} knot
     * @returns {{value: number, point: number[]}[]}
     */
    numberPoints(wall, knot) {
        return wall.diagram.arcs.flatMap(({component, from, to}, arc) => {
            if (to - from < NUMBERED_ARC * this.halfSize) return [];
            const {start, count} = knot.components[component], at = start + wrap((from + to) / 2, count);
            return [{value: wall.numbers.values[arc], point: this.wallPoint(wall, knot, at)}];
        });
    }

    /**
     * Dónde va la etiqueta de una pared si está de frente: la esquina que da hacia la cámara.
     * @param {ProjectionRoom['walls'][number]} wall
     */
    labelPoint(wall) {
        const point = this.walls.map(({side}) => side * LABEL_AT * this.halfSize);
        point[wall.axis] = -wall.side * this.halfSize;
        return point;
    }

    /**
     * Dónde se escribe la etiqueta de una pared sobre ella: contra la esquina libre, la que no toca a las otras dos. Se
     * la lee al derecho desde donde está la cámara.
     * @param {ProjectionRoom['walls'][number]} wall
     * @param {import('./camera.js').Camera} camera
     * @returns {Sheet}
     */
    labelSheet({axis, side}, camera) {
        const up = this._labelUp(axis, camera), right = cross(up, axisVector(axis, side));
        const corner = this.walls.map((wall) => wall.side);
        corner[axis] = 0;
        const fromRight = dot(corner, right) > 0, fromBottom = dot(corner, up) < 0;
        const origin = corner.map((v) => v * (1 - LABEL_MARGIN) * this.halfSize), pixel = LABEL_PIXEL * this.halfSize;
        origin[axis] = -side * this.halfSize;
        return {
            origin, across: right.map((v) => pixel * v), down: up.map((v) => -pixel * v), fromRight, fromBottom,
        };
    }

    /**
     * Hacia dónde es arriba en el texto de una pared. En el piso y en el techo va por el borde que se ve más acostado.
     * @param {number} axis
     * @param {import('./camera.js').Camera} camera
     */
    _labelUp(axis, camera) {
        const vertical = AXES.indexOf(Axis.Y), {right, up} = camera.basis;
        if (axis !== vertical) return axisVector(vertical);
        const other = planeAxes(vertical).find((v) => v !== this._floorAxis);
        if (Math.abs(right[other]) > TURN_LABEL * Math.abs(right[this._floorAxis])) this._floorAxis = other;
        const away = planeAxes(vertical).find((v) => v !== this._floorAxis);
        return axisVector(away, up[away] < 0 ? -1 : 1);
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
