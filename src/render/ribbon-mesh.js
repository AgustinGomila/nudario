/**
 * RibbonMesh — La cuerda como una cinta con medios giros, o como dos cruzadas en ángulo recto. Sin WebGL: solo arrays.
 *
 * Es la malla del tubo con otra sección. Con una cantidad impar de medios giros, la cinta cierra al revés de como
 * salió: es una banda de Möbius.
 *
 * El tubo es igual de todos lados, y se lo puede orientar de nuevo en cada cuadro. La cinta no: tiene que quedar pegada
 * a la cuerda. Por eso acompaña al nudo cuando gira entero, y sigue la cuenta de lo que se tuerce cuando se deforma.
 */

import {rotateVectors} from '../core/geometry/rotation.js';
import {bestTurn} from '../core/geometry/superpose.js';
import {axisVector, cross, unit} from '../core/geometry/vectors.js';
import {writheChanges, writhes} from '../core/geometry/writhe.js';
import {SUBDIVISIONS, TubeMesh} from './tube-mesh.js';

/**
 * Cómo va la cinta. Acostada y de canto son perpendiculares; en cruz son las dos a la vez.
 * @enum {string}
 */
export const RibbonPlane = Object.freeze({FLAT: 'flat', UPRIGHT: 'upright', CROSS: 'cross'});

/** Espesor de la cinta respecto de su ancho. */
export const THICKNESS = 0.14;
/** En cruz, del centro al medio de un brazo, respecto de medio ancho. */
const ARM = (1 + THICKNESS) / 2;
const TURN = 2 * Math.PI, QUARTER = Math.PI / 2;
/** Cuaternión de no girar: por ahí empieza a buscarse el giro de un cuadro al otro. */
const NO_TURN = Object.freeze([1, 0, 0, 0]);

/** @typedef {import('./tube-mesh.js').Section} Section */

/** Contornos, en sentido antihorario; de punta a punta miden 2. */
const BAND = [[1, -THICKNESS], [1, THICKNESS], [-1, THICKNESS], [-1, -THICKNESS]];
const PLUS = [0, 1, 2, 3].flatMap((k) => {
    const turn = ([x, y]) => [[x, y], [-y, x], [-x, -y], [y, -x]][k];
    return [[1, -THICKNESS], [1, THICKNESS], [THICKNESS, THICKNESS]].map(turn);
});

/** @type {Readonly<Record<string, Section>>} por RibbonPlane */
const SECTIONS = Object.freeze({
    [RibbonPlane.FLAT]: outline(BAND),
    [RibbonPlane.UPRIGHT]: outline(BAND.map(([x, y]) => [-y, x])),
    [RibbonPlane.CROSS]: outline(PLUS),
});

/** Las caras son rectas a lo ancho: se pintan de una vez. */
const STRIPS = 1;
/** Lo que queda sin pintar en cada borde, respecto de lo que mide la cara. */
const EDGE = 0.15;

/**
 * Las caras de cada sección: la de arriba de una cinta y la de abajo; en cruz, las dos de cada brazo.
 * @type {Readonly<Record<string, {center: number[], normal: number[], half: number}[]>>} por RibbonPlane; en radios
 */
const FACES = Object.freeze({
    [RibbonPlane.FLAT]: [1, -1].map((k) => ({center: [0, k * THICKNESS], normal: [0, k], half: 1})),
    [RibbonPlane.UPRIGHT]: [1, -1].map((k) => ({center: [k * THICKNESS, 0], normal: [k, 0], half: 1})),
    [RibbonPlane.CROSS]: [[1, 0], [0, 1], [-1, 0], [0, -1]].flatMap(([x, y]) => [1, -1].map((k) => ({
        center: [x * ARM - k * y * THICKNESS, y * ARM + k * x * THICKNESS], normal: [-k * y, k * x],
        half: 1 - ARM,
    }))),
});

/** Por dónde rueda la canica: una cara, o un rincón, desde el medio de la cinta. Por RibbonPlane. */
const TRACKS = Object.freeze({
    [RibbonPlane.FLAT]: {center: [0, 0], normal: [0, 1]},
    [RibbonPlane.UPRIGHT]: {center: [0, 0], normal: [1, 0]},
    [RibbonPlane.CROSS]: {center: [0, 0], normal: [Math.SQRT1_2, Math.SQRT1_2]},
});

/**
 * @typedef {Object} Ribbon
 * @property {number} width — en lados
 * @property {number} halfTurns — en cada cuerda; positivos, como un tornillo común
 * @property {string} plane — RibbonPlane
 * @property {boolean} [passing] — ver RibbonMesh.passing
 * @property {number[]} [twists] — ver RibbonMesh.twists: para repetir una cinta que ya se torció con el nudo
 */

export class RibbonMesh extends TubeMesh {
    /**
     * @param {import('../core/knots/knot.js').Knot} knot
     * @param {string} plane — RibbonPlane
     */
    constructor(knot, plane) {
        super(knot, SECTIONS[plane]);
        this.plane = plane;
        this.halfTurns = 0;
        this._twists = knot.components.map(() => 0);
        /** Lo que se enroscó cada cuerda desde el cuadro anterior, en vueltas. */
        this._coiled = this._twists;
        /** La cuenta empieza en el próximo cuadro: lo de antes no importa. */
        this._startsCount = true;
        /** La cuerda puede atravesarse, como en 4D o al cambiar un cruce. */
        this.passing = false;
        this._wasPassing = false;
        /** Cómo quedó en el cuadro anterior: los vértices, y el costado de la cinta en cada anillo. */
        this._lastPositions = null;
        this._sides = new Float64Array(this._normal.length);
        /** De trabajo: ver _layFrames(). */
        this._frames = [new Float64Array(this._normal.length), new Float64Array(this._normal.length)];
    }

    /** Por cuerda, lo que se tuerce la cinta sin contar los medios giros, en radianes. @returns {number[]} */
    get twists() {
        return [...this._twists];
    }

    /** @param {number[]} twists */
    set twists(twists) {
        this._twists = [...twists];
        this._startsCount = true;
    }

    /**
     * Un punto sobre una cara de la cinta. En cruz, sobre un rincón.
     * @param {number} component
     * @param {number} advance — desde el primer vértice, en lados; más de una vuelta sigue por donde continúe la cara
     * @param {number} height — desde el medio de la cinta
     */
    above(component, advance, height) {
        return this.on(component, advance, this.track, 0, height).slice(0, 3);
    }

    /** Por dónde rueda la canica. @returns {import('./tube-mesh.js').Face} */
    get track() {
        return {...TRACKS[this.plane], reach: this._radius, strips: STRIPS};
    }

    /** Las dos caras, o las ocho de una cruz: no dependen de desde dónde se mire. */
    faces() {
        return FACES[this.plane].map(({half, ...face}) => (
            {...face, reach: (1 - EDGE) * half * this._radius, strips: STRIPS}));
    }

    /**
     * Con medios giros impares, a la vuelta siguiente la cara sigue del otro lado.
     * @param {number} o — dónde empieza el xyz del anillo
     * @param {number} lap — cuántas vueltas se dieron antes
     * @param {import('./tube-mesh.js').Face} face
     * @param {number} across
     * @param {number} lift
     */
    _onRing(o, lap, {center, normal: [nx, ny]}, across, lift) {
        const turned = lap * this.halfTurns % 2 === 0 ? 1 : -1, r = this._radius;
        const side = [...this._sides.subarray(o, o + 3)].map((v) => turned * v);
        const other = cross([...this._tangent.subarray(o, o + 3)], side);
        const x = r * center[0] + lift * nx - across * ny, y = r * center[1] + lift * ny + across * nx;
        return [
            ...side.map((v, c) => this._path[o + c] + x * v + y * other[c]),
            ...side.map((v, c) => nx * v + ny * other[c]),
        ];
    }

    /**
     * @param {number} radius — medio ancho, en lados
     * @param {Float64Array|null} [values] — ver TubeMesh.update
     */
    update(radius, values = null) {
        const {positions} = this._knot;
        let coiled = null;
        if (this._lastPositions) {
            const before = centered(this._lastPositions);
            const {axis, angle} = bestTurn(before, centered(positions), NO_TURN);
            rotateVectors(this._sides, axis, angle);
            // Girar entera no la enrosca
            rotateVectors(before, axis, angle);
            if (!this._startsCount) coiled = this._coiledSince(before);
        }
        this._coiled = coiled ?? this._twists.map(() => 0);
        this._startsCount = false;
        this._wasPassing = this.passing;
        super.update(radius, values);
        this._lastPositions = positions.slice();
    }

    /**
     * Lo que se enroscó cada cuerda, en vueltas.
     * @param {Float64Array} before — los vértices en el cuadro anterior
     */
    _coiledSince(before) {
        const {_knot: knot} = this;
        let changes = writheChanges(knot, before);
        // Con un movimiento muy brusco hay que contarlo entero
        if (!changes) {
            const last = writhes({...knot, positions: before});
            changes = writhes(knot).map((v, c) => v - last[c]);
        }
        // Donde la cuerda se atraviesa cambia 2 de golpe, y ahí la cinta no se tuerce
        return this.passing || this._wasPassing ? changes.map((v) => v - 2 * Math.round(v / 2)) : changes;
    }

    /**
     * Cambia los medios giros. Lo demás se cuenta de nuevo, desde lo menos torcida que puede estar.
     * @param {number} halfTurns
     */
    setHalfTurns(halfTurns) {
        if (halfTurns === this.halfTurns) return;
        this.halfTurns = halfTurns;
        this._twists.fill(0);
        this._startsCount = true;
    }

    /**
     * Además de cerrar, da los medios giros, y elige desde qué ángulo empieza.
     * @param {number} component
     * @param {number} from — primer anillo
     * @param {number} rings
     */
    _twistOf(component, from, rings) {
        const closing = this._closingTwist(from, rings);
        // El mismo cierre se consigue con una vuelta de más. Lo que se desenroscó la cuerda se torció la cinta: con
        // ondas fuertes es más de media vuelta por cuadro, y la cuenta más parecida a la de antes no sería la buena
        const expected = this._twists[component] - TURN * this._coiled[component];
        const twist = closing + TURN * Math.round((expected - closing) / TURN);
        this._twists[component] = twist;
        const total = twist + Math.PI * this.halfTurns;
        this._layFrames(from, rings, total);
        const start = this._lastPositions ? this._followed(from, rings) : this._laidDown(component, from, rings);
        this._keepSides(from, rings, start);
        return {start, total};
    }

    /**
     * Los dos costados de cada anillo, como si el primero no estuviera girado. Los usan las tres que siguen.
     * @param {number} from
     * @param {number} rings
     * @param {number} total — lo que se tuerce, en radianes
     */
    _layFrames(from, rings, total) {
        const {_normal: n, _tangent: t, _frames: [side, other]} = this;
        const stepCos = Math.cos(total / rings), stepSin = Math.sin(total / rings);
        // El ángulo avanza parejo: girar el de antes tarda mucho menos que calcular su seno y su coseno
        for (let k = 0, cos = 1, sin = 0; k < rings; k++) {
            const o = 3 * (from + k);
            const nx = n[o], ny = n[o + 1], nz = n[o + 2], tx = t[o], ty = t[o + 1], tz = t[o + 2];
            const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
            side[o] = cos * nx + sin * bx;
            side[o + 1] = cos * ny + sin * by;
            side[o + 2] = cos * nz + sin * bz;
            other[o] = cos * bx - sin * nx;
            other[o + 1] = cos * by - sin * ny;
            other[o + 2] = cos * bz - sin * nz;
            [cos, sin] = [cos * stepCos - sin * stepSin, sin * stepCos + cos * stepSin];
        }
    }

    /**
     * El ángulo que más se parece a la cinta del cuadro anterior.
     * @param {number} from
     * @param {number} rings
     */
    _followed(from, rings) {
        const {_frames: [side, other], _sides: before} = this;
        let along = 0, across = 0;
        for (let o = 3 * from; o < 3 * (from + rings); o++) {
            along += side[o] * before[o];
            across += other[o] * before[o];
        }
        return Math.atan2(across, along);
    }

    /**
     * El ángulo con que la cinta queda lo más acostada posible sobre el plano de su cuerda.
     * @param {number} component
     * @param {number} from
     * @param {number} rings
     */
    _laidDown(component, from, rings) {
        const {_frames: [side, other]} = this, [x, y, z] = this._planeOf(component);
        let difference = 0, product = 0;
        for (let o = 3 * from; o < 3 * (from + rings); o += 3) {
            const a = side[o] * x + side[o + 1] * y + side[o + 2] * z;
            const b = other[o] * x + other[o + 1] * y + other[o + 2] * z;
            difference += a * a - b * b;
            product += 2 * a * b;
        }
        return Math.atan2(product, difference) / 2 + QUARTER;
    }

    /**
     * La perpendicular al plano en que más área encierra una cuerda; si no encierra ninguna, la vertical.
     * @param {number} component
     */
    _planeOf(component) {
        const {positions: p, next, components: {[component]: {start, count}}} = this._knot, area = [0, 0, 0];
        for (let i = start; i < start + count; i++) {
            const a = 3 * i, b = 3 * next[i];
            cross([p[a], p[a + 1], p[a + 2]], [p[b], p[b + 1], p[b + 2]]).forEach((v, c) => {
                area[c] += v;
            });
        }
        return Math.hypot(...area) > Number.EPSILON ? unit(area) : axisVector(1);
    }

    /**
     * Guarda cómo queda, para el cuadro siguiente.
     * @param {number} from
     * @param {number} rings
     * @param {number} start — ángulo del primer anillo
     */
    _keepSides(from, rings, start) {
        const {_frames: [side, other], _sides: kept} = this, cos = Math.cos(start), sin = Math.sin(start);
        for (let o = 3 * from; o < 3 * (from + rings); o++) kept[o] = cos * side[o] + sin * other[o];
    }
}

/**
 * Sección con aristas vivas: cada lado del contorno tiene sus dos vértices, con su normal.
 * @param {number[][]} corners — en sentido antihorario
 * @returns {Section}
 */
function outline(corners) {
    const points = corners.flatMap((corner, k) => {
        const end = corners[(k + 1) % corners.length], normal = unit([end[1] - corner[1], corner[0] - end[0]]);
        return [corner, end].map((at) => ({at, normal}));
    });
    return Object.freeze({points, faces: corners.map((_, k) => [2 * k, 2 * k + 1])});
}

/**
 * Las posiciones respecto de su centro.
 * @param {Float64Array} positions — xyz de cada una
 */
function centered(positions) {
    const count = positions.length / 3, out = new Float64Array(positions.length);
    // En cada cuadro: con map() y forEach() tarda más que buscar el giro
    let x = 0, y = 0, z = 0;
    for (let o = 0; o < positions.length; o += 3) {
        x += positions[o] / count;
        y += positions[o + 1] / count;
        z += positions[o + 2] / count;
    }
    for (let o = 0; o < positions.length; o += 3) {
        out[o] = positions[o] - x;
        out[o + 1] = positions[o + 1] - y;
        out[o + 2] = positions[o + 2] - z;
    }
    return out;
}
