/**
 * seifert-surface.js — Superficie de Seifert: de dos caras, y con la cuerda como único borde.
 *
 * Son los puntos desde donde la cuerda se ve con un mismo ángulo sólido. Para un círculo es una cúpula casi
 * plana; para cualquier otra curva, una superficie que siempre existe y no se corta.
 *
 * Se recorre a partir de la cuerda sobre una grilla de cubos partidos en tetraedros, y solo se calculan los
 * cubos que toca. Alcanza porque toda pieza de la superficie llega a la cuerda: una cerrada encerraría una
 * zona donde el ángulo sólido, que es armónico, sería constante.
 */

import {smoothPoint} from '../geometry/curves.js';
import {SolidAngle} from '../geometry/solid-angle.js';
import {CELL_PARTS, CORNERS, cubeAt, nodePoint, sharedSides, shifted} from './seifert-grid.js';
import {
    mendSpikes, neighborsOf, pinToRope, RopeFinder, ropeNormals, smooth, spreadBorder, surfaceShape, uniqueSides,
} from './seifert-mesh.js';

/**
 * El ángulo sólido elegido. Con 2π, el más plano, los nudos simétricos (el ocho, los borromeos) dan superficies con
 * agujeros de más; con este, casi todos dan la más simple.
 */
const LEVEL = 2.6 * Math.PI;
/** Se gira la mitad para que el nivel quede siempre en (−1, 0). */
const TURN = Object.freeze([Math.cos(Math.PI - LEVEL / 2), Math.sin(Math.PI - LEVEL / 2)]);
/** Lado de los cubos, en lados de la cuerda. */
const COARSE_CELL = 1.25, FINE_CELL = 0.8;

/**
 * Con qué cubos se arma. AUTO: gruesos, y si dos hebras muy juntas los confunden, de nuevo con finos. COARSE tarda unas
 * cuatro veces menos que FINE, pero puede quedar algún defecto entre esas hebras.
 * @enum {string}
 */
export const Grid = Object.freeze({AUTO: 'auto', COARSE: 'coarse', FINE: 'fine'});
const CELLS = Object.freeze({
    [Grid.AUTO]: [COARSE_CELL, FINE_CELL], [Grid.COARSE]: [COARSE_CELL], [Grid.FINE]: [FINE_CELL],
});
/** Hasta qué distancia, en lados, la superficie va junto con la cuerda. */
const REACH = 3;
/** Un vértice que pide moverse más de tantas veces lo que la cuerda, y un margen en lados, se quedó sin superficie. */
const STRAY_FACTOR = 3, STRAY_SLACK = 0.02;
/** Cuánto puede moverse la cuerda, en lados, de una vez, y en cuántos pasos como mucho. */
const STEP = 0.7, MAX_STEPS = 3;
/** Cuánto se simplifica la cuerda para calcular, en lados: bastante menos que su radio. */
const TOLERANCE = 0.08;
/** Cuentas de ángulo sólido entre una pausa y la siguiente. */
const BATCH = 64;
/** Ídem, búsquedas del punto más cercano de la cuerda, que son mucho más rápidas. */
const ANCHOR_BATCH = 512;

/**
 * @typedef {Object} SeifertSurface
 * @property {Float32Array} positions — xyz por vértice
 * @property {Float32Array} normals — ídem, hacia la misma cara en toda la superficie
 * @property {Uint32Array} triangles
 * @property {{pieces: number, borders: number, genus: number}} shape
 * @property {boolean} fine — hizo falta la grilla más fina
 * @property {number} ropeStart — desde este vértice, todos están sobre la cuerda
 * @property {Float64Array} ropeAt — de cada uno de esos, dónde: vértice del nudo + fracción
 * @property {{start: Uint32Array, list: Uint32Array}} neighbors — los de cada vértice que no está sobre la cuerda
 * @property {Float64Array|null} nearestAt — de cada uno de los otros, el punto más cercano de la cuerda; null: todavía
 *   no se buscó
 */

/**
 * Calcula de a partes: cede el control seguido, para repartir el trabajo entre cuadros.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {string} [grid] — Grid
 * @returns {Generator<void, SeifertSurface>}
 */
export function* seifertSurface(knot, grid = Grid.AUTO) {
    // La cuerda puede seguir moviéndose entre una pausa y la siguiente
    const still = {...knot, positions: knot.positions.slice()};
    let surface;
    for (const cell of CELLS[grid]) {
        surface = yield* traceSurface(still, cell);
        surface.fine = cell === FINE_CELL;
        // Un borde por cuerda: si no, la grilla no llegó a separar dos hebras
        if (surface.shape.borders === knot.components.length) break;
    }
    // La de apuro casi siempre se reemplaza en el cuadro siguiente: si no, los busca follow()
    if (grid !== Grid.COARSE) yield* anchorAll(surface, still);
    return surface;
}

/**
 * Arma la superficie con una grilla de un tamaño dado. Cede el control seguido.
 * @param {import('../knots/knot.js').Knot} knot — quieto hasta terminar
 * @param {number} cell — lado de cada cubo
 * @returns {Generator<void, SeifertSurface>}
 */
function* traceSurface(knot, cell) {
    const angle = new SolidAngle(knot, TOLERANCE), cut = new GridCut(angle, cell);
    yield* cut.walk(knot.positions);
    const surface = yield* buildMesh(cut, knot);
    yield* settleAll(surface, angle, cell);
    ropeNormals(surface);
    return surface;
}

/** El corte de la superficie con la grilla: qué lados y qué caras cruza, y los triángulos entre ellos. */
class GridCut {
    /**
     * @param {SolidAngle} angle
     * @param {number} cell — lado de cada cubo
     */
    constructor(angle, cell) {
        this._angle = angle;
        this.cell = cell;
        this._nodes = new Map();
        /** Coseno y seno en cada nodo visitado, de halfFromLevel(). */
        this.values = [];
        this._edges = new Map();
        /** Por vértice de la superficie: los dos nodos del lado que corta, y dónde empiezan sus `values`. */
        this.edgeNodes = [];
        this._faces = new Map();
        /** Por punto de la cuerda: los tres nodos de la cara que atraviesa, uno detrás de otro. */
        this.faceNodes = [];
        /** Vértices de los triángulos, de a tres; los de la cuerda, como −1 − índice. */
        this.corners = [];
        this._queue = [];
        this._seen = new Set();
        this._pair = new Float64Array(2);
        /** Del cubo en curso, dónde empiezan en `values` los de cada esquina. */
        this._at = new Int32Array(CORNERS.length);
    }

    /**
     * Recorre los cubos que toca la superficie, desde los de la cuerda.
     * @param {Float64Array} rope — xyz por vértice
     */
    * walk(rope) {
        for (let i = 0; i < rope.length; i += 3) this._visit(cubeAt(rope, i, this.cell));
        let pending = 0;
        while (this._queue.length > 0) {
            const cube = this._queue.pop(), before = this.values.length;
            this._cutCube(cube);
            pending += (this.values.length - before) / 2;
            if (pending >= BATCH) {
                pending = 0;
                yield;
            }
        }
    }

    /**
     * Dónde empiezan en `values` los de un nodo. Si es nuevo, los calcula.
     * @param {number} node
     */
    valueAt(node) {
        let index = this._nodes.get(node);
        if (index === undefined) {
            index = this.values.length;
            const [x, y, z] = nodePoint(node, this.cell);
            halfFromLevel(this._angle, x, y, z, this._pair);
            this.values.push(this._pair[0], this._pair[1]);
            this._nodes.set(node, index);
        }
        return index;
    }

    /** @param {number} cube — se recorre una sola vez */
    _visit(cube) {
        if (this._seen.has(cube)) return;
        this._seen.add(cube);
        this._queue.push(cube);
    }

    /** @param {number} cube */
    _cutCube(cube) {
        const {values, _at: at} = this;
        for (const corner of CORNERS) at[corner] = this.valueAt(shifted(cube, corner));
        // El corte es donde el seno cambia de signo con coseno negativo: ω/2 pasa por el nivel
        const crosses = ({from, to}) => {
            const sa = values[at[from] + 1], sb = values[at[to] + 1];
            return (values[at[from]] * sb - values[at[to]] * sa) / (sb - sa) < 0;
        };
        for (const {tetrahedron, cycles} of CELL_PARTS) {
            let mask = 0;
            for (let k = 0; k < tetrahedron.length; k++) if (values[at[tetrahedron[k]] + 1] >= 0) mask |= 1 << k;
            if (cycles[mask].length > 0) this._cutTetrahedron(cube, cycles[mask], cycles[mask].map(crosses));
        }
    }

    /**
     * Un tramo de lados cortados es un polígono. Si no da toda la vuelta, la cuerda pasa por acá: el polígono entra
     * y sale por las caras que ella atraviesa.
     * @param {number} cube
     * @param {{from: number, to: number, face: number[]}[]} cycle — lados entre esquinas de distinto signo, en ronda
     * @param {boolean[]} cut — cuáles corta la superficie
     */
    _cutTetrahedron(cube, cycle, cut) {
        const n = cycle.length, whole = cut.every(Boolean);
        cycle.forEach(({from, to}, k) => {
            if (!cut[k]) return;
            for (const step of sharedSides(from, to)) this._visit(cube + step);
            const previous = (k + n - 1) % n;
            // Cada polígono se arma una vez, desde su primer lado
            if (whole ? k !== 0 : cut[previous]) return;
            const polygon = whole ? [] : [this._ropeVertex(cube, cycle[previous].face)];
            let last = k;
            for (let step = 0; step < n && cut[(k + step) % n]; step++) {
                last = (k + step) % n;
                polygon.push(this._edgeVertex(cube, cycle[last]));
            }
            if (!whole) polygon.push(this._ropeVertex(cube, cycle[last].face));
            for (let i = 2; i < polygon.length; i++) this.corners.push(polygon[0], polygon[i - 1], polygon[i]);
        });
    }

    /**
     * @param {number} cube
     * @param {{from: number, to: number}} edge — esquinas del cubo
     */
    _edgeVertex(cube, {from, to}) {
        const key = CORNERS.length * shifted(cube, from) + (to ^ from);
        let vertex = this._edges.get(key);
        if (vertex === undefined) {
            vertex = this._edges.size;
            this._edges.set(key, vertex);
            this.edgeNodes.push(shifted(cube, from), shifted(cube, to), this._at[from], this._at[to]);
        }
        return vertex;
    }

    /**
     * @param {number} cube
     * @param {number[]} face — tres esquinas del cubo
     */
    _ropeVertex(cube, [a, b, c]) {
        const key = CORNERS.length * (CORNERS.length * shifted(cube, a) + (b ^ a)) + (c ^ a);
        let point = this._faces.get(key);
        if (point === undefined) {
            point = this._faces.size;
            this._faces.set(key, point);
            this.faceNodes.push(shifted(cube, a), shifted(cube, b), shifted(cube, c));
        }
        return -1 - point;
    }
}

/**
 * La malla del corte, con el borde sobre la cuerda y los triángulos emparejados. Le falta ajustarse al nivel exacto.
 * @param {GridCut} cut
 * @param {import('../knots/knot.js').Knot} knot
 * @returns {Generator<void, SeifertSurface>}
 */
function* buildMesh(cut, knot) {
    const {cell, values, edgeNodes, faceNodes} = cut;
    const ropeStart = edgeNodes.length / 4, borderCount = faceNodes.length / 3, total = ropeStart + borderCount;
    const positions = new Float32Array(3 * total), normals = new Float32Array(3 * total);
    const ropeAt = new Float64Array(borderCount), finder = new RopeFinder(knot);
    for (let v = 0; v < ropeStart; v++) {
        const e = 4 * v, from = nodePoint(edgeNodes[e], cell), to = nodePoint(edgeNodes[e + 1], cell);
        const t = levelBetween(values, edgeNodes[e + 2], edgeNodes[e + 3]);
        for (let c = 0; c < 3; c++) positions[3 * v + c] = from[c] + t * (to[c] - from[c]);
    }
    for (let k = 0; k < borderCount; k++) {
        const [a, b, c] = [0, 1, 2].map((corner) => nodePoint(faceNodes[3 * k + corner], cell));
        ropeAt[k] = finder.nearest((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3);
        if (k % ANCHOR_BATCH === ANCHOR_BATCH - 1) yield;
    }
    const triangles = Uint32Array.from(cut.corners, (corner) => (corner < 0 ? ropeStart - 1 - corner : corner));
    const sides = uniqueSides(triangles, total);
    yield;
    const shape = surfaceShape(triangles, sides, total), neighbors = neighborsOf(sides, ropeStart);
    const surface = {positions, normals, triangles, ropeStart, ropeAt, nearestAt: null, shape, neighbors};
    // La grilla deja triángulos dados vuelta junto a la cuerda: se reparten antes de ajustarlos
    spreadBorder(surface, sides, knot);
    pinToRope(surface, knot);
    yield;
    smooth(surface, sides);
    yield;
    return surface;
}

/**
 * Lleva los vértices al nivel exacto. Cede el control seguido.
 * @param {SeifertSurface} surface
 * @param {SolidAngle} angle
 * @param {number} cell — lado de cada cubo
 */
function* settleAll(surface, angle, cell) {
    for (let v = 0; v < surface.ropeStart; v++) {
        settle(surface, v, angle, cell / 2, true);
        if (v % BATCH === BATCH - 1) yield;
    }
}

/**
 * Anota qué punto de la cuerda tiene más cerca cada vértice, para follow(). Cede el control seguido.
 * @param {SeifertSurface} surface
 * @param {import('../knots/knot.js').Knot} knot — la cuerda, donde estaba al armar la superficie
 */
function* anchorAll(surface, knot) {
    const {positions: p, ropeStart} = surface, finder = new RopeFinder(knot), nearestAt = new Float64Array(ropeStart);
    for (let v = 0; v < ropeStart; v++) {
        nearestAt[v] = finder.nearest(p[3 * v], p[3 * v + 1], p[3 * v + 2]);
        if (v % ANCHOR_BATCH === ANCHOR_BATCH - 1) yield;
    }
    surface.nearestAt = nearestAt;
}

/**
 * Hace que la superficie acompañe a la cuerda que se movió un poco, sin armarla de nuevo.
 * @param {SeifertSurface} surface
 * @param {import('../knots/knot.js').Knot} knot
 * @param {Float64Array} before — dónde estaba la cuerda
 * @param {0|1|null} [turn] — qué mitad de los vértices llevar a la superficie exacta, que es lo que más tarda;
 *   null: todos
 */
export function follow(surface, knot, before, turn = null) {
    if (!surface.nearestAt) for (const _ of anchorAll(surface, {...knot, positions: before})) ;
    // Un movimiento grande se hace en pasos: Newton necesita empezar cerca
    const steps = Math.min(MAX_STEPS, Math.max(1, Math.ceil(largestMove(knot.positions, before) / STEP)));
    let from = before;
    for (let k = 1; k <= steps; k++) {
        const to = k === steps ? knot.positions : before.map((v, i) => v + k / steps * (knot.positions[i] - v));
        followStep(surface, {...knot, positions: to}, from, turn);
        from = to;
    }
    ropeNormals(surface);
}

/**
 * Un paso de follow(): lleva los vértices con la cuerda y los ajusta. No rehace las normales del borde.
 * @param {SeifertSurface} surface
 * @param {import('../knots/knot.js').Knot} knot
 * @param {Float64Array} before — dónde estaba la cuerda
 * @param {0|1|null} turn — qué mitad de los vértices ajustar; null: todos
 */
function followStep(surface, knot, before, turn) {
    const {positions: p, ropeStart, nearestAt} = surface, angle = new SolidAngle(knot, TOLERANCE);
    const old = {...knot, positions: before}, now = new Float64Array(3), then = new Float64Array(3);
    // Donde un agujero se cierra, la superficie desaparece de golpe y sus vértices no tienen adónde ir: se
    // dispersarían. Se reconocen porque tendrían que saltar mucho más que la cuerda; esos quedan como están hasta la
    // próxima malla
    const limit = STRAY_FACTOR * largestMove(knot.positions, before) + STRAY_SLACK;
    for (let v = 0; v < ropeStart; v++) {
        // Primero va con el tramo de cuerda que tiene más cerca, tanto más cuanto más cerca
        const vertex = Math.floor(nearestAt[v]), t = nearestAt[v] - vertex, o = 3 * v;
        smoothPoint(knot, vertex, t, now);
        smoothPoint(old, vertex, t, then);
        const distance = (p[o] - then[0]) ** 2 + (p[o + 1] - then[1]) ** 2 + (p[o + 2] - then[2]) ** 2;
        const share = 1 / (1 + distance / REACH ** 2);
        for (let c = 0; c < 3; c++) p[o + c] += share * (now[c] - then[c]);
        if (turn === null || v % 2 === turn) settle(surface, v, angle, limit, false);
    }
    pinToRope(surface, knot);
    mendSpikes(surface);
}

/**
 * Lo mínimo que puede valer el género de una superficie de una pieza, según el polinomio de Alexander.
 * @param {number[]} polynomial
 * @param {number} components
 * @returns {number|null} null si el polinomio es 0, que no dice nada
 */
export function genusBound(polynomial, components) {
    if (polynomial.length === 0) return null;
    return Math.max(0, Math.ceil((polynomial.length - components) / 2));
}

// ─── Vértices ─────────────────────────────────────────────────────────────

/**
 * En qué parte de un lado ω/2 pasa por el nivel, si creciera parejo.
 * @param {number[]} values — coseno y seno en cada nodo, de halfFromLevel()
 * @param {number} a — dónde empiezan los de una punta en `values`
 * @param {number} b — ídem, los de la otra
 */
function levelBetween(values, a, b) {
    const before = Math.atan2(-values[a + 1], -values[a]), after = Math.atan2(-values[b + 1], -values[b]);
    return before / (before - after);
}

/**
 * (cos, sen) de la mitad del ángulo sólido, girados: en el nivel elegido valen (−1, 0).
 * @param {SolidAngle} angle
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {Float64Array} out — recibe coseno y seno
 */
function halfFromLevel(angle, x, y, z, out) {
    angle.half(x, y, z, out);
    const [re, im] = out;
    out[0] = re * TURN[0] - im * TURN[1];
    out[1] = re * TURN[1] + im * TURN[0];
}

const measured = new Float64Array(5);

/**
 * Un paso de Newton de un vértice hacia la superficie, y su normal.
 * @param {Pick<SeifertSurface, 'positions'|'normals'>} surface
 * @param {number} v — el vértice
 * @param {SolidAngle} angle
 * @param {number} limit — largo máximo del paso
 * @param {boolean} clamp — si pide más: true, llegar hasta el límite; false, no moverlo
 */
function settle({positions: p, normals: n}, v, angle, limit, clamp) {
    const o = 3 * v;
    angle.halfAndGradient(p[o], p[o + 1], p[o + 2], measured);
    const [re, im, gx, gy, gz] = measured, steep = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
    // ω − nivel, en (−2π, 2π]
    const excess = 2 * Math.atan2(-(re * TURN[1] + im * TURN[0]), -(re * TURN[0] - im * TURN[1]));
    const length = Math.abs(excess) / steep;
    if (length > limit && !clamp) return;
    const step = -Math.sign(excess) * Math.min(length, limit) / steep;
    p[o] += step * gx;
    p[o + 1] += step * gy;
    p[o + 2] += step * gz;
    n[o] = gx / steep;
    n[o + 1] = gy / steep;
    n[o + 2] = gz / steep;
}

/**
 * Lo que se movió el punto que más se movió.
 * @param {Float64Array} p — xyz de cada punto
 * @param {Float64Array} q — ídem, en el otro momento
 */
export function largestMove(p, q) {
    let most = 0;
    for (let i = 0; i < p.length; i += 3) {
        most = Math.max(most, (p[i] - q[i]) ** 2 + (p[i + 1] - q[i + 1]) ** 2 + (p[i + 2] - q[i + 2]) ** 2);
    }
    return Math.sqrt(most);
}
