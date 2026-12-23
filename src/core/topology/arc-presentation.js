/**
 * arc-presentation.js — Presentación de arcos de un nudo: un dibujo en una grilla de n × n, con un tramo horizontal por
 * fila y uno vertical por columna, y los verticales siempre por arriba.
 *
 * Tres movimientos cambian la grilla y no el nudo: pasar una fila o columna de una punta a la otra; intercambiar dos
 * vecinas cuyos extremos no se entrelazan; y juntar dos vecinas unidas por un tramo, que saca una fila y una columna,
 * o hacer lo contrario (Cromwell). Se juntan todas las que se pueda, y cuando no quedan se mezcla al azar.
 */

import {gridDrawing} from './grid-drawing.js';

/**
 * @typedef {Object} ArcPresentation
 * @property {number[][]} rows — de abajo hacia arriba, las dos columnas que une cada fila, contadas desde 1: la
 *   notación de Knot Atlas
 * @property {number[]} ropes — de qué cuerda es cada fila
 */

/** Cuántas veces se mezcla sin conseguir nada antes de terminar. Con 100, algún enlace tórico queda con uno de más. */
const PATIENCE = 150;
/** Intercambios de cada mezcla, por fila. */
const SHUFFLES = 4;
/** Generador congruencial, para que el resultado sea siempre el mismo. */
const RANDOM = Object.freeze({multiplier: 1103515245, increment: 12345, modulus: 2 ** 31, seed: 7});

/**
 * Una con pocos arcos, no siempre la que menos tiene.
 * @param {import('../knots/knot.js').Knot} knot
 * @returns {ArcPresentation}
 */
export function arcPresentation(knot) {
    const grid = new Grid(gridDrawing(knot));
    grid.reduce();
    let best = grid.presentation();
    for (let tries = 0; tries < PATIENCE; tries++) {
        // Intercambiar no siempre alcanza: primero se agranda un poco, para salir por otro lado
        grid.split();
        grid.shuffle();
        grid.reduce();
        if (grid.size < best.rows.length) {
            best = grid.presentation();
            tries = -1;
        }
    }
    return best;
}

/** Las filas y columnas. Cada una es una línea, { rope, place, ends }: su cuerda, su lugar y las dos que une. */
class Grid {
    /** @param {import('./grid-drawing.js').PlanePoint[][]} ropes — esquinas, de gridDrawing() */
    constructor(ropes) {
        const rows = [], columns = [];
        for (const [rope, corners] of ropes.entries()) {
            const n = corners.length, own = corners.map(([x, y], k) => ({rope, at: k % 2 ? x : y, place: 0, ends: []}));
            own.forEach((line, k) => {
                line.ends = [own[(k + n - 1) % n], own[(k + 1) % n]];
                (k % 2 ? columns : rows).push(line);
            });
        }
        /** Filas y columnas, cada una en su orden. */
        this._lines = [rows, columns];
        for (const lines of this._lines) renumber(lines.sort((a, b) => a.at - b.at));
        this._random = RANDOM.seed;
    }

    get size() {
        return this._lines[0].length;
    }

    /** @returns {ArcPresentation} */
    presentation() {
        const [rows] = this._lines;
        return {rows: rows.map(({ends}) => ends.map(({place}) => place + 1)), ropes: rows.map(({rope}) => rope)};
    }

    /** Junta líneas hasta que no quede ninguna para juntar. */
    reduce() {
        for (let k = 0, since = 0; since < 2; k++) since = this._joinAny(k % 2) ? 0 : since + 1;
    }

    /** Intercambia vecinas al azar. */
    shuffle() {
        for (let k = 0; k < 2 * SHUFFLES * this.size; k++) {
            const lines = this._lines[k % 2], i = this._pick(lines.length), j = (i + 1) % lines.length;
            if (linked(lines[i], lines[j]) || interlaced(lines[i], lines[j])) continue;
            [lines[i], lines[j]] = [lines[j], lines[i]];
            lines[i].place = i;
            lines[j].place = j;
        }
    }

    /** Lo contrario de juntar: parte una línea al azar en dos vecinas, unidas por un tramo nuevo. */
    split() {
        const axis = this._pick(2), lines = this._lines[axis], others = this._lines[1 - axis];
        const line = lines[this._pick(lines.length)], {rope} = line, far = line.ends[1];
        const bridge = {rope, place: 0, ends: [line]}, half = {rope, place: 0, ends: [bridge, far]};
        bridge.ends.push(half);
        line.ends[1] = bridge;
        far.ends[far.ends.indexOf(line)] = half;
        lines.splice(line.place + 1, 0, half);
        others.splice(this._pick(others.length + 1), 0, bridge);
        renumber(lines);
        renumber(others);
    }

    /**
     * Busca una línea que pueda correrse hasta otra a la que está unida, y las junta.
     * @param {0|1} axis — filas o columnas
     */
    _joinAny(axis) {
        const lines = this._lines[axis], n = lines.length;
        if (n <= 2) return false;
        for (const line of lines) {
            for (const step of [1, n - 1]) {
                for (let at = (line.place + step) % n; at !== line.place; at = (at + step) % n) {
                    const other = lines[at];
                    if (linked(line, other)) {
                        if (this._join(axis, line, other)) return true;
                        break;
                    }
                    if (interlaced(line, other)) break;
                }
            }
        }
        return false;
    }

    /**
     * Junta `line` con `other`: se van ella y el tramo que las unía.
     * @param {0|1} axis
     * @param {Object} line
     * @param {Object} other
     * @returns {boolean} false: son un anillo entero, que ya no se puede achicar
     */
    _join(axis, line, other) {
        const bridge = line.ends.find((end) => other.ends.includes(end));
        const far = line.ends[line.ends[0] === bridge ? 1 : 0];
        if (other.ends.includes(far)) return false;
        other.ends[other.ends.indexOf(bridge)] = far;
        far.ends[far.ends.indexOf(line)] = other;
        this._remove(axis, line);
        this._remove(1 - axis, bridge);
        return true;
    }

    /** @param {0|1} axis @param {Object} line */
    _remove(axis, line) {
        this._lines[axis].splice(line.place, 1);
        renumber(this._lines[axis]);
    }

    /** @param {number} count @returns {number} un entero al azar, menor que `count` */
    _pick(count) {
        this._random = (this._random * RANDOM.multiplier + RANDOM.increment) % RANDOM.modulus;
        return Math.floor(this._random / RANDOM.modulus * count);
    }
}

/** @param {Object[]} lines — en orden */
function renumber(lines) {
    lines.forEach((line, k) => {
        line.place = k;
    });
}

/** Las une un tramo. @param {Object} a @param {Object} b */
const linked = (a, b) => a.ends[0] === b.ends[0] || a.ends[0] === b.ends[1]
    || a.ends[1] === b.ends[0] || a.ends[1] === b.ends[1];

/** Un extremo de una está entre los de la otra, y el otro no. @param {Object} a @param {Object} b */
function interlaced(a, b) {
    const low = Math.min(a.ends[0].place, a.ends[1].place), high = Math.max(a.ends[0].place, a.ends[1].place);
    const isBetween = ({place}) => place > low && place < high;
    return isBetween(b.ends[0]) !== isBetween(b.ends[1]);
}
