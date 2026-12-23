/** seifert-mesh.js — La malla de una superficie de Seifert: su forma, su borde sobre la cuerda y su emparejado. */

import {shortWay, smoothPoint, wrap} from '../geometry/curves.js';
import {unit} from '../geometry/vectors.js';

/** Vueltas para emparejar el borde y la malla. */
const BORDER_ROUNDS = 20, SMOOTH_ROUNDS = 4;
/**
 * Un vértice más lejos que esto, en lados, del promedio de sus vecinos es un pico. En una malla recién hecha casi no
 * hay.
 */
const SPIKE = 1;
/** Vueltas para repartir un pico entre los que lo rodean. */
const MEND_ROUNDS = 12;
/**
 * Dos puntos seguidos del borde más lejos que esto sobre la cuerda, en lados, son de hebras distintas que la grilla no
 * llegó a separar.
 */
const BORDER_JUMP = 3;
/** La fracción de un lado no llega a 1: ese punto es ya el vértice siguiente. */
const LAST_FRACTION = 0.999;
/** Más que los vértices de cualquier malla: con él, dos índices entran en un solo número. */
const INDEX_SPAN = 2 ** 26;

/**
 * Forma de una superficie, contando vértices, lados y caras.
 * @param {Uint32Array} triangles
 * @param {ReturnType<typeof uniqueSides>} sides
 * @returns {{pieces: number, borders: number, genus: number}} `genus`: sumado entre las piezas
 */
export function surfaceShape(triangles, {ends, uses}) {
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

/**
 * Lados de la malla, de a dos vértices, y cuántos triángulos usan cada uno.
 * @param {Uint32Array} triangles
 */
export function uniqueSides(triangles) {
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
 * Pone el borde sobre la cuerda tal como está ahora.
 * @param {Pick<import('./seifert-surface.js').SeifertSurface, 'positions'|'ropeStart'|'ropeAt'>} surface
 * @param {import('../knots/knot.js').Knot} knot
 */
export function pinToRope({positions, ropeStart, ropeAt}, knot) {
    for (let k = 0; k < ropeAt.length; k++) {
        const vertex = Math.floor(ropeAt[k]);
        smoothPoint(knot, vertex, ropeAt[k] - vertex, positions, 3 * (ropeStart + k));
    }
}

/**
 * Reparte los puntos del borde a lo largo de la cuerda: cada uno, al medio de sus dos vecinos. Los de otra hebra no
 * cuentan: lo arrastrarían lejos de su lugar.
 * @param {Pick<import('./seifert-surface.js').SeifertSurface, 'ropeStart'|'ropeAt'>} surface
 * @param {ReturnType<typeof uniqueSides>} sides
 * @param {import('../knots/knot.js').Knot} knot
 */
export function spreadBorder({ropeStart, ropeAt}, {ends, uses}, {components, componentOf}) {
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
                if (before[other] < start || before[other] >= start + count) continue;
                const step = shortWay(before[other] - before[k], count);
                if (Math.abs(step) < BORDER_JUMP) move += step;
            }
            const at = wrap(before[k] - start + move / (2 * near.length || 1), count);
            ropeAt[k] = start + at;
        });
    }
}

/**
 * Lleva cada vértice interior hacia el promedio de sus vecinos. El borde no se mueve.
 * @param {Pick<import('./seifert-surface.js').SeifertSurface, 'positions'|'ropeStart'>} surface
 * @param {ReturnType<typeof uniqueSides>} sides
 */
export function smooth({positions: p, ropeStart}, {ends}) {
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
 * Los vecinos de cada vértice interior, uno detrás de otro: los de `v` van de start[v] a start[v + 1].
 * @param {ReturnType<typeof uniqueSides>} sides
 * @param {number} ropeStart
 * @returns {{start: Uint32Array, list: Uint32Array}}
 */
export function neighborsOf({ends}, ropeStart) {
    const start = new Uint32Array(ropeStart + 1);
    for (const v of ends) if (v < ropeStart) start[v + 1]++;
    for (let v = 0; v < ropeStart; v++) start[v + 1] += start[v];
    const list = new Uint32Array(start[ropeStart]), filled = start.slice();
    for (let i = 0; i < ends.length; i++) if (ends[i] < ropeStart) list[filled[ends[i]]++] = ends[i ^ 1];
    return {start, list};
}

/**
 * Alisa los picos: lleva al promedio de sus vecinos a cada vértice que se apartó demasiado, y también su normal.
 * @param {Pick<import('./seifert-surface.js').SeifertSurface, 'positions'|'normals'|'ropeStart'|'neighbors'>} surface
 */
export function mendSpikes({positions: p, normals: n, ropeStart, neighbors: {start, list}}) {
    let mended = true;
    for (let round = 0; round < MEND_ROUNDS && mended; round++) {
        mended = false;
        for (let v = 0; v < ropeStart; v++) {
            let x = 0, y = 0, z = 0;
            for (let k = start[v]; k < start[v + 1]; k++) {
                const o = 3 * list[k];
                x += p[o];
                y += p[o + 1];
                z += p[o + 2];
            }
            const count = start[v + 1] - start[v], a = 3 * v;
            x /= count;
            y /= count;
            z /= count;
            if ((p[a] - x) ** 2 + (p[a + 1] - y) ** 2 + (p[a + 2] - z) ** 2 <= SPIKE * SPIKE) continue;
            mended = true;
            p[a] = x;
            p[a + 1] = y;
            p[a + 2] = z;
            for (let c = 0; c < 3; c++) {
                let sum = 0;
                for (let k = start[v]; k < start[v + 1]; k++) sum += n[3 * list[k] + c];
                n[a + c] = sum / count;
            }
        }
    }
}

/**
 * Sobre la cuerda el gradiente no está definido: se toma el promedio de los vértices vecinos.
 * @param {Pick<import('./seifert-surface.js').SeifertSurface, 'normals'|'triangles'|'ropeStart'>} surface
 */
export function ropeNormals({normals: n, triangles, ropeStart}) {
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
export function nearestOnRope({next}, p, [x, y, z]) {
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
