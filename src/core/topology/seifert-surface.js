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

/**
 * El ángulo sólido elegido. Con 2π, el más plano, los nudos simétricos (el ocho, los borromeos) dan superficies con
 * agujeros de más; con este, casi todos dan la más simple.
 */
const LEVEL = 2.6 * Math.PI;
/** Se gira la mitad para que el nivel quede siempre en (−1, 0). */
const TURN = Object.freeze([Math.cos(Math.PI - LEVEL / 2), Math.sin(Math.PI - LEVEL / 2)]);
/** Lado de los cubos, en lados de la cuerda. Si dos hebras muy juntas confunden al primero, se usa el segundo. */
const CELLS = Object.freeze([1.25, 0.8]);
/** Corre la grilla, para que no coincida con nudos simétricos. */
const SHIFT = Object.freeze([0.137, 0.211, 0.309]);
/** Índices de la grilla: −512..511 por eje. */
const SPAN = 1024, HALF = SPAN / 2;
const STRIDE = Object.freeze([1, SPAN, SPAN * SPAN]);
/** Vueltas para emparejar el borde y la malla. */
const BORDER_ROUNDS = 20, SMOOTH_ROUNDS = 4;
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
/** La fracción de un lado no llega a 1: ese punto es ya el vértice siguiente. */
const LAST_FRACTION = 0.999;
/** Más que los vértices de cualquier malla: con él, dos índices entran en un solo número. */
const INDEX_SPAN = 2 ** 26;
/** Esquinas de un cubo, como suma de bits x=1, y=2, z=4. */
const CORNERS = Object.freeze([0, 1, 2, 3, 4, 5, 6, 7]);

/**
 * Los seis tetraedros de un cubo, todos con la diagonal 0–7. Cada esquina es una suma de bits x=1, y=2, z=4,
 * y cada tetraedro va de 0 a 7 sumando un bit por vez: por eso cubos vecinos coinciden en la cara común.
 */
const TETRAHEDRA = [[0, 1, 3, 7], [0, 1, 5, 7], [0, 2, 3, 7], [0, 2, 6, 7], [0, 4, 5, 7], [0, 4, 6, 7]];
/** Por tetraedro y por signos de sus esquinas: los lados que cruzan, en orden y mirados desde el lado de salida. */
const CYCLES = TETRAHEDRA.map((corners) => Array.from({length: 16}, (_, mask) => crossedCycle(corners, mask)));

/**
 * @typedef {Object} SeifertSurface
 * @property {Float32Array} positions — xyz por vértice
 * @property {Float32Array} normals — ídem, hacia la misma cara en toda la superficie
 * @property {Uint32Array} triangles
 * @property {{pieces: number, borders: number, genus: number}} shape
 * @property {boolean} fine — hizo falta la grilla más fina
 * @property {number} ropeStart — desde este vértice, todos están sobre la cuerda
 * @property {Float64Array} ropeAt — de cada uno de esos, dónde: vértice del nudo + fracción
 * @property {Float64Array} nearestAt — de cada uno de los otros, el punto más cercano de la cuerda
 */

/**
 * Calcula de a partes: cede el control seguido, para repartir el trabajo entre cuadros.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {boolean} [fine] — empezar por la grilla más fina
 * @returns {Generator<void, SeifertSurface>}
 */
export function* seifertSurface(knot, fine = false) {
    let surface;
    for (const cell of fine ? CELLS.slice(1) : CELLS) {
        surface = yield* traceSurface(knot, cell);
        surface.fine = cell !== CELLS[0];
        // Un borde por cuerda: si no, la grilla no llegó a separar dos hebras
        if (surface.shape.borders === knot.components.length) break;
    }
    return surface;
}

/**
 * Arma la superficie con una grilla de un tamaño dado. Cede el control seguido.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {number} cell — lado de cada cubo
 */
function* traceSurface(knot, cell) {
    const angle = new SolidAngle(knot, TOLERANCE), rope = knot.positions.slice();
    const nodes = new Map(), values = [], edges = new Map(), edgeNodes = [], faces = new Map(), faceNodes = [];
    const corners = [];   // por triángulo; los de la cuerda, como −1 − índice
    const pair = new Float64Array(2);
    const valueOf = (node) => {
        let index = nodes.get(node);
        if (index === undefined) {
            index = values.length;
            const [x, y, z] = nodePoint(node, cell);
            halfFromLevel(angle, x, y, z, pair);
            values.push(pair[0], pair[1]);
            nodes.set(node, index);
        }
        return index;
    };
    const edgeVertex = (cube, a, b) => numbered(edges, edgeNodes, CORNERS.length * shifted(cube, a) + (b ^ a), cube, a, b);
    const ropeVertex = (cube, [a, b, c]) => -1
        - numbered(faces, faceNodes, CORNERS.length * (CORNERS.length * shifted(cube, a) + (b ^ a)) + (c ^ a), cube, a, b, c);

    const queue = [], seen = new Set();
    const visit = (cube) => {
        if (seen.has(cube)) return;
        seen.add(cube);
        queue.push(cube);
    };
    for (let i = 0; i < rope.length; i += 3) visit(cubeAt(rope, i, cell));

    let pending = 0;
    while (queue.length > 0) {
        const cube = queue.pop(), before = values.length;
        const at = CORNERS.map((corner) => valueOf(shifted(cube, corner)));
        // El corte es donde el seno cambia de signo con coseno negativo: ω/2 pasa por el nivel
        const crosses = (a, b) => {
            const sa = values[at[a] + 1], sb = values[at[b] + 1];
            return (values[at[a]] * sb - values[at[b]] * sa) / (sb - sa) < 0;
        };
        TETRAHEDRA.forEach((tetrahedron, t) => {
            let mask = 0;
            tetrahedron.forEach((corner, k) => {
                if (values[at[corner] + 1] >= 0) mask |= 1 << k;
            });
            const cycle = CYCLES[t][mask];
            if (cycle.length === 0) return;
            const cut = cycle.map(({from, to}) => crosses(from, to));
            cycle.forEach(({from, to, face}, k) => {
                if (cut[k]) for (const step of sharedSides(from, to)) visit(cube + step);
                // Un tramo de lados cortados es un polígono. Si no da toda la vuelta, la cuerda pasa por acá: el
                // polígono entra y sale por las caras que ella atraviesa
                const n = cycle.length, previous = (k + n - 1) % n;
                if (!cut[k] || (cut[previous] && !(k === 0 && cut.every(Boolean)))) return;
                const polygon = cut.every(Boolean) ? [] : [ropeVertex(cube, cycle[previous].face)];
                let last = k;
                for (let step = 0; step < n && cut[(k + step) % n]; step++) {
                    last = (k + step) % n;
                    polygon.push(edgeVertex(cube, cycle[last].from, cycle[last].to));
                }
                if (!cut.every(Boolean)) polygon.push(ropeVertex(cube, cycle[last].face));
                for (let i = 2; i < polygon.length; i++) corners.push(polygon[0], polygon[i - 1], polygon[i]);
            });
        });
        pending += (values.length - before) / 2;
        if (pending >= BATCH) {
            pending = 0;
            yield;
        }
    }

    const ropeStart = edgeNodes.length, total = ropeStart + faceNodes.length;
    const positions = new Float32Array(3 * total), normals = new Float32Array(3 * total);
    const ropeAt = new Float64Array(faceNodes.length);
    edgeNodes.forEach(([cube, a, b], v) => {
        const from = shifted(cube, a), to = shifted(cube, b);
        positions.set(onLevel(nodePoint(from, cell), nodePoint(to, cell), values, nodes.get(from), nodes.get(to)), 3 * v);
    });
    for (let k = 0; k < faceNodes.length; k++) {
        const [cube, ...face] = faceNodes[k], points = face.map((corner) => nodePoint(shifted(cube, corner), cell));
        ropeAt[k] = nearestOnRope(knot, rope, [0, 1, 2].map((c) => (points[0][c] + points[1][c] + points[2][c]) / 3));
        if (k % BATCH === BATCH - 1) yield;
    }
    const triangles = Uint32Array.from(corners, (corner) => (corner < 0 ? ropeStart - 1 - corner : corner));
    const sides = uniqueSides(triangles);
    yield;
    const nearestAt = new Float64Array(ropeStart);
    const surface = {positions, normals, triangles, ropeStart, ropeAt, nearestAt, shape: surfaceShape(triangles, sides)};
    // La grilla deja triángulos dados vuelta junto a la cuerda: se reparten antes de ajustarlos
    spreadBorder(surface, sides, knot);
    pinToRope(surface, {...knot, positions: rope});
    yield;
    smooth(surface, sides);
    yield;
    const point = new Float64Array(3);
    for (let v = 0; v < ropeStart; v++) {
        settle(surface, v, angle, cell / 2, true);
        for (let c = 0; c < 3; c++) point[c] = positions[3 * v + c];
        nearestAt[v] = nearestOnRope(knot, rope, point);
        if (v % BATCH === BATCH - 1) yield;
    }
    ropeNormals(surface);
    return surface;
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
    // Donde un agujero se cierra, la superficie desaparece de golpe y sus vértices no tienen adónde ir: se dispersarían.
    // Se reconocen porque tendrían que saltar mucho más que la cuerda; esos quedan como están hasta la próxima malla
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

/**
 * Pone el borde sobre la cuerda tal como está ahora.
 * @param {Pick<SeifertSurface, 'positions'|'ropeStart'|'ropeAt'>} surface
 * @param {import('../knots/knot.js').Knot} knot
 */
function pinToRope({positions, ropeStart, ropeAt}, knot) {
    for (let k = 0; k < ropeAt.length; k++) {
        const vertex = Math.floor(ropeAt[k]);
        smoothPoint(knot, vertex, ropeAt[k] - vertex, positions, 3 * (ropeStart + k));
    }
}

/**
 * Forma de una superficie, contando vértices, lados y caras.
 * @param {Uint32Array} triangles
 * @param {ReturnType<typeof uniqueSides>} sides
 * @returns {{pieces: number, borders: number, genus: number}} `genus`: sumado entre las piezas
 */
function surfaceShape(triangles, {ends, uses}) {
    const pieces = new Groups(), borders = new Groups();
    uses.forEach((count, side) => {
        const a = ends[2 * side], b = ends[2 * side + 1];
        pieces.join(a, b);
        if (count === 1) borders.join(a, b);
    });
    const euler = pieces.size - uses.length + triangles.length / 3;
    return {pieces: pieces.count, borders: borders.count, genus: (2 * pieces.count - euler - borders.count) / 2};
}

/** Conjuntos disjuntos: qué quedó unido con qué. */
class Groups {
    constructor() {
        this._parent = new Map();
        this.count = 0;
    }

    get size() {
        return this._parent.size;
    }

    /**
     * Une los conjuntos de dos elementos.
     * @param {number} a
     * @param {number} b
     */
    join(a, b) {
        const ra = this._root(a), rb = this._root(b);
        if (ra === rb) return;
        this._parent.set(ra, rb);
        this.count--;
    }

    /**
     * El elemento que representa a su conjunto. Si es nuevo, empieza uno propio.
     * @param {number} a
     */
    _root(a) {
        if (!this._parent.has(a)) {
            this._parent.set(a, a);
            this.count++;
        }
        let root = a;
        while (this._parent.get(root) !== root) root = this._parent.get(root);
        while (a !== root) {
            const next = this._parent.get(a);
            this._parent.set(a, root);
            a = next;
        }
        return root;
    }
}

// ─── Grilla ───────────────────────────────────────────────────────────────

/**
 * El nodo o cubo corrido a una esquina: `corner` en bits x, y, z.
 * @param {number} node
 * @param {number} corner
 */
function shifted(node, corner) {
    return node + (corner & 1) + (corner & 2 ? STRIDE[1] : 0) + (corner & 4 ? STRIDE[2] : 0);
}

/**
 * Lugar de un nodo de la grilla.
 * @param {number} node
 * @param {number} cell — lado de cada cubo
 */
function nodePoint(node, cell) {
    return [node % SPAN, Math.floor(node / SPAN) % SPAN, Math.floor(node / STRIDE[2])]
        .map((index, c) => (index - HALF + SHIFT[c]) * cell);
}

/**
 * El cubo que contiene un punto.
 * @param {Float64Array} p — xyz de cada punto
 * @param {number} i — dónde empieza el punto en `p`
 * @param {number} cell — lado de cada cubo
 */
function cubeAt(p, i, cell) {
    return STRIDE.reduce((sum, stride, c) => sum + stride * (Math.floor(p[i + c] / cell - SHIFT[c]) + HALF), 0);
}

/**
 * Hacia qué cubos vecinos hay que seguir si la superficie corta este lado.
 * @param {number} from — esquina del cubo, en bits x, y, z
 * @param {number} to — la otra punta del lado
 */
function sharedSides(from, to) {
    const steps = [];
    STRIDE.forEach((stride, axis) => {
        const bit = 1 << axis;
        if ((from & bit) === (to & bit)) steps.push(from & bit ? stride : -stride);
    });
    return steps;
}

/**
 * El número de `key`, y si es nuevo guarda sus datos.
 * @param {Map<number, number>} map — número de cada clave
 * @param {number[][]} list — datos de cada número
 * @param {number} key
 * @param {...number} data — los que se guardan
 */
function numbered(map, list, key, ...data) {
    let index = map.get(key);
    if (index === undefined) {
        index = list.length;
        map.set(key, index);
        list.push(data);
    }
    return index;
}

/**
 * Lados de un tetraedro que unen esquinas de distinto signo, en ronda; `face`: la cara hacia el siguiente.
 * @param {number[]} corners — las cuatro del tetraedro, en bits x, y, z
 * @param {number} mask — un bit por esquina: si su signo es positivo
 */
function crossedCycle(corners, mask) {
    const plus = corners.filter((_, k) => mask >> k & 1), minus = corners.filter((_, k) => !(mask >> k & 1));
    if (plus.length === 0 || minus.length === 0) return [];
    let pairs;
    if (plus.length === 2) {
        pairs = [[plus[0], minus[0]], [plus[0], minus[1]], [plus[1], minus[1]], [plus[1], minus[0]]];
    } else {
        pairs = plus.length === 1 ? minus.map((m) => [plus[0], m]) : plus.map((p) => [p, minus[0]]);
    }
    // ω/2 crece al pasar por el nivel, de seno positivo a negativo: la normal va de plus a minus
    const point = (corner) => [corner & 1, corner >> 1 & 1, corner >> 2 & 1];
    const [a, b, c] = pairs.map(([p, m]) => point(p).map((v, k) => (v + point(m)[k]) / 2));
    const u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
    const out = point(minus[0]).map((v, k) => v - point(plus[0])[k]);
    const side = [0, 1, 2].reduce((sum, k) => sum
        + out[k] * (u[(k + 1) % 3] * w[(k + 2) % 3] - u[(k + 2) % 3] * w[(k + 1) % 3]), 0);
    if (side < 0) pairs.reverse();
    const sorted = (list) => [...new Set(list)].sort((p, q) => p - q);
    return pairs.map((ends, k) => {
        const [from, to] = sorted(ends);
        return {from, to, face: sorted([...ends, ...pairs[(k + 1) % pairs.length]])};
    });
}

// ─── Vértices ─────────────────────────────────────────────────────────────

/**
 * Punto del lado donde ω/2 pasa por el nivel, si creciera parejo.
 * @param {number[]} from — una punta del lado, xyz
 * @param {number[]} to — la otra
 * @param {number[]} values — coseno y seno en cada nodo, de halfFromLevel()
 * @param {number} a — dónde empiezan los de `from` en `values`
 * @param {number} b — ídem, los de `to`
 */
function onLevel(from, to, values, a, b) {
    const before = Math.atan2(-values[a + 1], -values[a]), after = Math.atan2(-values[b + 1], -values[b]);
    const t = before / (before - after);
    return from.map((v, c) => v + t * (to[c] - v));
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
function largestMove(p, q) {
    let most = 0;
    for (let i = 0; i < p.length; i += 3) {
        most = Math.max(most, (p[i] - q[i]) ** 2 + (p[i + 1] - q[i + 1]) ** 2 + (p[i + 2] - q[i + 2]) ** 2);
    }
    return Math.sqrt(most);
}

/**
 * El mismo vector con largo 1.
 * @param {ArrayLike<number>} vector — xyz
 */
function unit([x, y, z]) {
    const length = Math.hypot(x, y, z) || 1;
    return [x / length, y / length, z / length];
}

/**
 * Lados de la malla, de a dos vértices, y cuántos triángulos usan cada uno.
 * @param {Uint32Array} triangles
 */
function uniqueSides(triangles) {
    const index = new Map(), ends = [], uses = [];
    for (let i = 0; i < triangles.length; i++) {
        const a = triangles[i], b = triangles[i % 3 === 2 ? i - 2 : i + 1];
        const key = Math.min(a, b) * INDEX_SPAN + Math.max(a, b), found = index.get(key);
        if (found === undefined) {
            index.set(key, uses.length);
            ends.push(a, b);
            uses.push(1);
        } else uses[found]++;
    }
    return {ends, uses};
}

/**
 * Reparte los puntos del borde a lo largo de la cuerda: cada uno, al medio de sus dos vecinos.
 * @param {Pick<SeifertSurface, 'ropeStart'|'ropeAt'>} surface
 * @param {ReturnType<typeof uniqueSides>} sides
 * @param {import('../knots/knot.js').Knot} knot
 */
function spreadBorder({ropeStart, ropeAt}, {ends, uses}, {components, componentOf}) {
    const neighbors = Array.from(ropeAt, () => []);
    uses.forEach((count, side) => {
        const a = ends[2 * side] - ropeStart, b = ends[2 * side + 1] - ropeStart;
        if (count !== 1 || a < 0 || b < 0) return;
        neighbors[a].push(b);
        neighbors[b].push(a);
    });
    // Media distancia por vuelta: llevarlos hasta el medio los haría oscilar
    for (let round = 0; round < BORDER_ROUNDS; round++) {
        const before = ropeAt.slice();
        neighbors.forEach((near, k) => {
            const {start, count} = components[componentOf[Math.floor(before[k])]];
            let move = 0;
            for (const other of near) {
                const d = before[other] - before[k];
                move += d - count * Math.round(d / count);
            }
            const at = (before[k] - start + move / (2 * near.length || 1) + count) % count;
            ropeAt[k] = start + at;
        });
    }
}

/**
 * Lleva cada vértice interior hacia el promedio de sus vecinos. El borde no se mueve.
 * @param {Pick<SeifertSurface, 'positions'|'ropeStart'>} surface
 * @param {ReturnType<typeof uniqueSides>} sides
 */
function smooth({positions: p, ropeStart}, {ends}) {
    const sum = new Float64Array(3 * ropeStart), count = new Uint16Array(ropeStart);
    for (let i = 0; i < ends.length; i++) if (ends[i] < ropeStart) count[ends[i]]++;
    for (let round = 0; round < SMOOTH_ROUNDS; round++) {
        sum.fill(0);
        for (let i = 0; i < ends.length; i += 2) {
            const a = ends[i], b = ends[i + 1];
            for (let c = 0; c < 3; c++) {
                if (a < ropeStart) sum[3 * a + c] += p[3 * b + c];
                if (b < ropeStart) sum[3 * b + c] += p[3 * a + c];
            }
        }
        for (let i = 0; i < sum.length; i++) p[i] = (p[i] + 2 * sum[i] / count[Math.floor(i / 3)]) / 3;
    }
}

/**
 * Sobre la cuerda el gradiente no está definido: se toma el promedio de los vértices vecinos.
 * @param {Pick<SeifertSurface, 'normals'|'triangles'|'ropeStart'>} surface
 */
function ropeNormals({normals: n, triangles, ropeStart}) {
    n.fill(0, 3 * ropeStart);
    for (let i = 0; i < triangles.length; i++) {
        const to = triangles[i];
        if (to < ropeStart) continue;
        for (let k = i - i % 3, end = k + 3; k < end; k++) {
            const from = triangles[k];
            if (from < ropeStart) for (let c = 0; c < 3; c++) n[3 * to + c] += n[3 * from + c];
        }
    }
    for (let v = ropeStart; v < n.length / 3; v++) n.set(unit(n.subarray(3 * v, 3 * v + 3)), 3 * v);
}

/**
 * @param {import('../knots/knot.js').Knot} knot — solo importa qué vértices se siguen
 * @param {Float64Array} p — xyz de cada vértice
 * @param {ArrayLike<number>} point — xyz
 * @returns {number} posición sobre la cuerda: vértice + fracción
 */
function nearestOnRope({next}, p, [x, y, z]) {
    let best = Infinity, at = 0;
    for (let i = 0; i < next.length; i++) {
        const a = 3 * i, b = 3 * next[i];
        const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
        const ex = x - p[a], ey = y - p[a + 1], ez = z - p[a + 2];
        const t = Math.max(0, Math.min(LAST_FRACTION, (ex * dx + ey * dy + ez * dz) / (dx * dx + dy * dy + dz * dz)));
        const distance = (ex - t * dx) ** 2 + (ey - t * dy) ** 2 + (ez - t * dz) ** 2;
        if (distance < best) {
            best = distance;
            at = i + t;
        }
    }
    return at;
}
