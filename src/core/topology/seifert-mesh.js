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
/** Ningún elemento: los índices empiezan en 0. */
const NONE = -1;
/** Lados seguidos de la cuerda que RopeFinder descarta juntos. */
const BLOCK = 8;
/** Margen, por el redondeo, para no descartar al más cercano. */
const SLACK = 1 + 1e-9;

/**
 * Forma de una superficie, contando vértices, lados y caras.
 * @param {Uint32Array} triangles
 * @param {ReturnType<typeof uniqueSides>} sides
 * @param {number} vertexCount
 * @returns {{pieces: number, borders: number, genus: number}} `genus`: sumado entre las piezas
 */
export function surfaceShape(triangles, {ends, uses}, vertexCount) {
    const pieces = new Groups(vertexCount), borders = new Groups(vertexCount);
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
    /** @param {number} capacity — los elementos van de 0 a capacity − 1 */
    constructor(capacity) {
        this._parent = new Int32Array(capacity).fill(NONE);
        /** Elementos que aparecieron, y conjuntos que forman. */
        this.size = 0;
        this.count = 0;
    }

    /**
     * Une los conjuntos de dos elementos.
     * @param {number} a
     * @param {number} b
     */
    join(a, b) {
        const ra = this._root(a), rb = this._root(b);
        if (ra === rb) return;
        this._parent[ra] = rb;
        this.count--;
    }

    /**
     * El elemento que representa a su conjunto. Si es nuevo, empieza uno propio.
     * @param {number} a
     */
    _root(a) {
        const parent = this._parent;
        if (parent[a] === NONE) {
            parent[a] = a;
            this.size++;
            this.count++;
        }
        let root = a;
        while (parent[root] !== root) root = parent[root];
        while (a !== root) {
            const next = parent[a];
            parent[a] = root;
            a = next;
        }
        return root;
    }
}

/**
 * Lados de la malla, de a dos vértices, y cuántos triángulos usan cada uno.
 * @param {Uint32Array} triangles
 * @param {number} vertexCount
 * @returns {{ends: Uint32Array, uses: Uint32Array}}
 */
export function uniqueSides(triangles, vertexCount) {
    const ends = new Uint32Array(2 * triangles.length), uses = new Uint32Array(triangles.length);
    // Los lados que salen de cada vértice hacia uno mayor, encadenados: el último, y de cada lado, el anterior
    const last = new Int32Array(vertexCount).fill(NONE), previous = new Int32Array(triangles.length);
    let count = 0;
    for (let i = 0; i < triangles.length; i++) {
        const a = triangles[i], b = triangles[i % 3 === 2 ? i - 2 : i + 1], low = Math.min(a, b), both = a + b;
        let side = last[low];
        while (side !== NONE && ends[2 * side] + ends[2 * side + 1] !== both) side = previous[side];
        if (side === NONE) {
            ends[2 * count] = a;
            ends[2 * count + 1] = b;
            previous[count] = last[low];
            last[low] = side = count++;
        }
        uses[side]++;
    }
    return {ends: ends.subarray(0, 2 * count), uses: uses.subarray(0, count)};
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
            if (a < ropeStart) addPoint(sum, 3 * a, p, 3 * b);
            if (b < ropeStart) addPoint(sum, 3 * b, p, 3 * a);
        }
        for (let v = 0, i = 0; v < ropeStart; v++) {
            for (const end = i + 3; i < end; i++) p[i] = (p[i] + 2 * sum[i] / count[v]) / 3;
        }
    }
}

/**
 * Suma un punto a otro.
 * @param {Float64Array} to — xyz de cada punto
 * @param {number} i — dónde empieza el que recibe
 * @param {Float32Array} from — ídem
 * @param {number} j — dónde empieza el que se suma
 */
function addPoint(to, i, from, j) {
    to[i] += from[j];
    to[i + 1] += from[j + 1];
    to[i + 2] += from[j + 2];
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

/** Busca el punto de la cuerda más cercano a otro. Los puntos que se piden seguidos conviene que estén cerca. */
export class RopeFinder {
    /** @param {import('../knots/knot.js').Knot} knot — quieto mientras se busca */
    constructor({next, positions}) {
        this._next = next;
        this._positions = positions;
        /** Una esfera por bloque de lados, que los contiene: centro y radio. */
        this._spheres = new Float64Array(4 * Math.ceil(next.length / BLOCK));
        for (let block = 0; 4 * block < this._spheres.length; block++) this._enclose(block);
        this._last = 0;
    }

    /**
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @returns {number} posición sobre la cuerda: vértice + fracción. Si hay empate, la primera
     */
    nearest(x, y, z) {
        const spheres = this._spheres, count = this._next.length;
        // El del punto anterior suele quedar cerca: con esa distancia ya se descarta casi todo
        let best = this._distance(this._last, x, y, z) * SLACK + Number.MIN_VALUE, reach = Math.sqrt(best);
        let at = 0;
        for (let i = 0, s = 0; i < count; i += BLOCK, s += 4) {
            const far = reach + spheres[s + 3];
            const away = (x - spheres[s]) ** 2 + (y - spheres[s + 1]) ** 2 + (z - spheres[s + 2]) ** 2;
            if (away > far * far * SLACK) continue;
            for (let k = i, end = Math.min(count, i + BLOCK); k < end; k++) {
                const distance = this._distance(k, x, y, z);
                if (distance >= best) continue;
                best = distance;
                reach = Math.sqrt(best);
                this._last = k;
                at = k + this._fraction(k, x, y, z);
            }
        }
        return at;
    }

    /** @param {number} block */
    _enclose(block) {
        const p = this._positions, from = BLOCK * block, to = Math.min(this._next.length, from + BLOCK);
        const ends = [];
        for (let i = from; i < to; i++) ends.push(3 * i, 3 * this._next[i]);
        const center = [0, 1, 2].map((c) => ends.reduce((sum, o) => sum + p[o + c], 0) / ends.length);
        const radius = Math.max(...ends.map((o) => Math.hypot(...center.map((v, c) => p[o + c] - v))));
        this._spheres.set([...center, radius], 4 * block);
    }

    /**
     * Qué parte del lado hay que avanzar para llegar a su punto más cercano.
     * @param {number} side
     * @param {number} x
     * @param {number} y
     * @param {number} z
     */
    _fraction(side, x, y, z) {
        const p = this._positions, a = 3 * side, b = 3 * this._next[side];
        const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
        const along = (x - p[a]) * dx + (y - p[a + 1]) * dy + (z - p[a + 2]) * dz;
        return Math.max(0, Math.min(LAST_FRACTION, along / (dx * dx + dy * dy + dz * dz)));
    }

    /**
     * Distancia al cuadrado hasta un lado.
     * @param {number} side
     * @param {number} x
     * @param {number} y
     * @param {number} z
     */
    _distance(side, x, y, z) {
        const p = this._positions, a = 3 * side, b = 3 * this._next[side], t = this._fraction(side, x, y, z);
        return (x - p[a] - t * (p[b] - p[a])) ** 2 + (y - p[a + 1] - t * (p[b + 1] - p[a + 1])) ** 2
            + (z - p[a + 2] - t * (p[b + 2] - p[a + 2])) ** 2;
    }
}
