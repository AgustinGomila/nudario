/**
 * equilibrium.js — Los números en equilibrio de un nudo que se mueve: un número módulo N por arco, y en cada cruce
 * sale = 2 · arriba − entra. Son los equilibrios de knot-automaton.js, con t = −1.
 *
 * En cada punto de la cuerda el número solo cambia si otra hebra le pasa por encima. Entonces, de un diagrama al
 * siguiente, los arcos largos conservan el que tenían sus vértices, y los que recién nacen se deducen con la regla. No
 * hace falta saber qué movimiento de Reidemeister hubo.
 */

import {wrap} from '../geometry/curves.js';
import {gcd} from '../knots/generators.js';
import {findCrossings} from './crossings.js';
import {arcRelations} from './diagram.js';
import {EquilibriumSearch} from './equilibrium-search.js';

/** El N más grande que se usa: con más cifras, los números taparían los diagramas. */
const MAX_MODULUS = 99;
/** El de los enlaces con determinante 0: tienen equilibrios con cualquiera. */
const MODULUS_FOR_ZERO = 5;
/** Cuánto puede moverse un vértice de una vez, en lados. Si se movió más, se parte el camino. */
const MAX_ADVANCE = 0.3;
/** En cuántas partes, como mucho. */
const MAX_PIECES = 24;
/** Con tantos vértices, que un arco cambie de número es sospechoso: hubo demasiados cambios juntos. */
const SURE_VERTICES = 3;
/** Cuántas veces se parte a la mitad un tramo sospechoso. */
const MAX_DEPTH = 6;
/** El número de un vértice que todavía no tiene. */
const UNKNOWN = -1;

/**
 * El N con el que conviene ver un nudo: su determinante o, si es muy grande, un divisor.
 * @param {number} determinant
 * @returns {number} 1: solo hay equilibrio con el mismo número en todos los arcos; Infinity: ninguno es chico
 */
export function naturalModulus(determinant) {
    if (determinant === 0) return MODULUS_FOR_ZERO;
    if (determinant <= MAX_MODULUS) return determinant;
    for (let divisor = MAX_MODULUS; divisor > 1; divisor--) if (determinant % divisor === 0) return divisor;
    return Infinity;
}

/**
 * Un equilibrio con más de un número. Siempre el mismo para el mismo diagrama.
 * @param {ReturnType<typeof arcRelations>} diagram
 * @param {number} modulus
 * @returns {number[]|null} por arco; null si no hay
 */
export function balancedValues({relations, arcCount}, modulus) {
    // Sumar lo mismo a todos no cambia nada: el primer arco vale 0, y las incógnitas son los demás
    const rows = relations.map(({over, incoming, outgoing}) => {
        const row = new Array(arcCount).fill(0);
        row[over] += 2;
        row[incoming] -= 1;
        row[outgoing] -= 1;
        return row.slice(1).map((v) => wrap(v, modulus));
    });
    const {diagonal, columns} = diagonalize(rows, arcCount - 1, modulus);
    // Cada incógnita nueva y cumple d · y ≡ 0: hay otra que 0 si d y N tienen un divisor común
    const shared = diagonal.map((d) => gcd(modulus, d)), most = Math.max(1, ...shared);
    if (most === 1) return null;
    const chosen = shared.indexOf(most);
    return [0, ...columns.map((row) => row[chosen] * (modulus / most) % modulus)];
}

/**
 * Lleva una matriz a una diagonal sumando y cambiando filas y columnas, módulo N. Modifica `rows`.
 * @param {number[][]} rows
 * @param {number} count — de columnas
 * @param {number} modulus
 * @returns {{diagonal: number[], columns: number[][]}} `columns`: de las incógnitas nuevas a las de antes
 */
function diagonalize(rows, count, modulus) {
    const columns = Array.from({length: count}, (_, i) => Array.from({length: count}, (_, j) => (i === j ? 1 : 0)));
    const diagonal = new Array(count).fill(0);
    for (let k = 0; k < count; k++) {
        for (let pivot = smallest(rows, k); pivot; pivot = smallest(rows, k)) {
            [rows[k], rows[pivot.row]] = [rows[pivot.row], rows[k]];
            for (const row of [...rows, ...columns]) [row[k], row[pivot.column]] = [row[pivot.column], row[k]];
            const value = rows[k][k];
            for (let r = k + 1; r < rows.length; r++) {
                const times = Math.floor(rows[r][k] / value);
                if (times) for (let c = k; c < count; c++) rows[r][c] = wrap(rows[r][c] - times * rows[k][c], modulus);
            }
            for (let c = k + 1; c < count; c++) {
                const times = Math.floor(rows[k][c] / value);
                if (times) for (const row of [...rows, ...columns]) row[c] = wrap(row[c] - times * row[k], modulus);
            }
            // Los restos que queden son más chicos: alguno será el próximo
            const isAlone = rows.every((row, r) => r <= k || row[k] === 0)
                && rows[k].every((v, c) => c <= k || v === 0);
            if (!isAlone) continue;
            diagonal[k] = value;
            break;
        }
    }
    return {diagonal, columns};
}

/**
 * El menor número que no es 0, de la fila y la columna `from` en adelante.
 * @param {number[][]} rows
 * @param {number} from
 */
function smallest(rows, from) {
    let best = null;
    for (let row = from; row < rows.length; row++) {
        for (let column = from; column < rows[row].length; column++) {
            const value = rows[row][column];
            if (value === 0 || (best && value >= best.value)) continue;
            best = {row, column, value};
            if (value === 1) return best;
        }
    }
    return best;
}

/**
 * Sigue los números de un nudo visto desde una dirección, y también desde atrás. Si una hebra atraviesa a otra, el nudo
 * cambia y la regla deja de dar: entonces busca otro equilibrio desde los números que había.
 */
export class EquilibriumFollower {
    /**
     * @param {number[]} direction — hacia el observador
     * @param {() => number} [random] — de 0 a 1, como Math.random
     */
    constructor(direction, random = Math.random) {
        this._direction = direction;
        this._random = random;
        this.forget();
    }

    /** El próximo diagrama empieza con números nuevos. */
    forget() {
        this._knot = null;
        /** El N que se pidió, y el que se usa: ver follow(). */
        this._asked = this._modulus = 0;
        this._positions = null;
        /** El número de cada vértice, visto de frente y de atrás; null si no hay equilibrio. */
        this._front = this._back = null;
        /** Lo último fue pass(). */
        this._isPassing = false;
        /**
         * Las búsquedas, o null: los números siguen al nudo.
         * @type {{front: EquilibriumSearch, back: EquilibriumSearch}|null}
         */
        this._search = null;
    }

    /** Hay números que seguir. */
    get isFollowing() {
        return this._front !== null || this._back !== null;
    }

    /** El N que se usa. */
    get modulus() {
        return this._modulus;
    }

    /** Buscando otro equilibrio, o ya encontrado con el nudo quieto; null si no. */
    get search() {
        return this._search;
    }

    /**
     * Mientras una hebra atraviesa a otra: cada vértice conserva su número, aunque los cruces no cumplan.
     * @param {import('../knots/knot.js').Knot} knot — el mismo de la vez anterior, o el que sigue desde ese lugar
     * @param {import('./crossings.js').Crossing[]} crossings — los que se ven de frente
     * @returns {{front: number[]|null, back: number[]|null}} por arco, en el orden de `buildDiagram`
     */
    pass(knot, crossings) {
        if (!this.isFollowing) return {front: null, back: null};
        this._settle();
        this._inherit(knot);
        this._isPassing = true;
        return {
            front: this._votedValues(crossings, this._front),
            back: this._votedValues(crossings.map(fromBehind), this._back),
        };
    }

    /**
     * Pasa los números a un nudo que está en el mismo lugar que el de antes.
     * @param {import('../knots/knot.js').Knot} knot
     */
    _inherit(knot) {
        if (knot !== this._knot) {
            const nearest = nearestVertices(this._positions, knot.positions);
            this._front = nearest.map((vertex) => this._front[vertex]);
            this._back = nearest.map((vertex) => this._back[vertex]);
            this._knot = knot;
        }
        this._positions = knot.positions.slice();
    }

    /**
     * El número más repetido de cada arco. Un arco sin vértices lleva el que tenía el lado en que está.
     * @param {import('./crossings.js').Crossing[]} crossings
     * @param {Int32Array} vertices — el número de cada uno
     */
    _votedValues(crossings, vertices) {
        const {arcCount, relations} = arcRelations(this._knot, crossings);
        const found = votes(arcOfVertices(this._knot, crossings), vertices, arcCount).map(({value}) => value);
        // Un arco tan corto empieza y termina en un cruce: se parece al que entra
        for (let k = 0; k < arcCount && found.includes(UNKNOWN); k++) {
            for (const {
                incoming,
                outgoing
            } of relations) if (found[outgoing] === UNKNOWN) found[outgoing] = found[incoming];
        }
        return found.map((value) => Math.max(0, value));
    }

    /**
     * Empieza a buscar otro equilibrio, desde los números que quedaron.
     * @param {import('./crossings.js').Crossing[]} crossings — de frente
     */
    _startSearch(crossings) {
        const searchOf = (seen, vertices) => {
            const {_modulus: modulus, _random: random} = this, diagram = arcRelations(this._knot, seen);
            const values = this._votedValues(seen, vertices).map((value) => value % modulus);
            const fallback = balancedValues(diagram, modulus) ?? values.map(() => 0);
            return new EquilibriumSearch(diagram, {modulus, values, fallback, random});
        };
        this._search = {
            front: searchOf(crossings, this._front), back: searchOf(crossings.map(fromBehind), this._back),
        };
    }

    /** Termina las búsquedas, y se queda con lo que encontraron. */
    _settle() {
        if (!this._search) return;
        const {front, back} = this._search, crossings = findCrossings({
            ...this._knot, positions: this._positions,
        }, this._direction);
        front.settle();
        back.settle();
        const spread = (seen, values) => Int32Array.from(arcOfVertices(this._knot, seen), (arc) => values[arc]);
        this._front = spread(crossings, front.values);
        this._back = spread(crossings.map(fromBehind), back.values);
        this._search = null;
    }

    /**
     * @param {import('../knots/knot.js').Knot} knot — el mismo de la vez anterior, movido, o uno nuevo
     * @param {number} modulus — con 1 no hay más que un número, y no se los sigue. Pero si recién dejó de haberlos,
     *   porque una hebra atravesó a otra, sigue con el N de antes: se ve cómo quedan todos iguales
     * @param {import('./crossings.js').Crossing[]} [crossings] — los que se ven de frente; si faltan, se los busca
     * @returns {{front: number[]|null, back: number[]|null}} por arco, en el orden de `buildDiagram`
     */
    follow(knot, modulus, crossings = findCrossings(knot, this._direction)) {
        if (this._isPassing) {
            this._isPassing = false;
            this._inherit(knot);
            this._asked = modulus;
            // Si ya eran todos iguales, seguirían así: con otro nudo, conviene empezar de nuevo
            const isPlain = [this._front, this._back].every((side) => side.every((value) => value === side[0]));
            if (modulus > 1) this._modulus = isPlain ? 0 : modulus;
            if (this._modulus) this._startSearch(crossings);
        }
        if (knot !== this._knot || modulus !== this._asked || this._modulus === 0) {
            this.forget();
            this._knot = knot;
            this._asked = this._modulus = modulus;
            if (modulus > 1) this._front = this._back = new Int32Array(knot.vertexCount).fill(UNKNOWN);
            this._positions = knot.positions.slice();
            return this._keep(this._carry(crossings));
        }
        if (this._search) {
            const {front, back} = this._search;
            if (knot.positions.every((v, i) => v === this._positions[i])) return {
                front: front.values,
                back: back.values
            };
            this._settle();
        }
        const from = this._positions, to = knot.positions.slice();
        const pieces = Math.max(1, Math.min(MAX_PIECES, Math.ceil(farthest(from, to) / MAX_ADVANCE)));
        for (let k = 1; k < pieces; k++) this._advance(between(from, to, k / pieces));
        return this._advance(to, crossings);
    }

    /**
     * Sigue los números hasta otro lugar. Si algo no cierra, pasa antes por la mitad del camino.
     * @param {Float64Array} to
     * @param {import('./crossings.js').Crossing[]} [crossings] — en ese lugar, de frente
     * @param {number} [depth] — cuántas veces más se puede partir
     * @returns {{front: number[]|null, back: number[]|null}}
     */
    _advance(to, crossings = findCrossings({...this._knot, positions: to}, this._direction), depth = MAX_DEPTH) {
        const next = this._carry(crossings);
        if (depth > 0 && (next.front.isDoubtful || next.back.isDoubtful)) {
            this._advance(between(this._positions, to, 1 / 2), undefined, depth - 1);
            return this._advance(to, crossings, depth - 1);
        }
        this._positions = to;
        return this._keep(next);
    }

    /** @param {import('./crossings.js').Crossing[]} crossings — de frente */
    _carry(crossings) {
        return {
            front: this._carrySide(crossings, this._front),
            back: this._carrySide(crossings.map(fromBehind), this._back),
        };
    }

    /** Se queda con un estado. @param {ReturnType<EquilibriumFollower['_carry']>} state */
    _keep({front, back}) {
        this._front = front.vertices;
        this._back = back.vertices;
        return {front: front.values, back: back.values};
    }

    /**
     * Pasa los números a otro diagrama.
     * @param {import('./crossings.js').Crossing[]} crossings
     * @param {Int32Array|null} vertices — el número que tenía cada uno
     * @returns {{values: number[]|null, vertices: Int32Array|null, isDoubtful: boolean}} por arco y por vértice, y si
     *   pudo haberse perdido
     */
    _carrySide(crossings, vertices) {
        if (!vertices) return {values: null, vertices, isDoubtful: false};
        const {_knot: knot, _modulus: modulus} = this, diagram = arcRelations(knot, crossings);
        const arcs = arcOfVertices(knot, crossings);
        const candidates = votes(arcs, vertices, diagram.arcCount),
            carried = carriedValues(diagram, modulus, candidates);
        const values = carried ?? balancedValues(diagram, modulus);
        const isKnown = candidates.some(({size}) => size > 0);
        return {
            values, vertices: values && Int32Array.from(arcs, (arc) => values[arc]),
            isDoubtful: isKnown && (!carried
                || candidates.some(({value, size}, arc) => size >= SURE_VERTICES && value !== carried[arc])),
        };
    }
}

/**
 * El vértice más cercano a cada uno de otro nudo.
 * @param {Float64Array} from — xyz de cada uno
 * @param {Float64Array} to — xyz de los del otro
 * @returns {Int32Array} uno de `from` por cada uno de `to`
 */
function nearestVertices(from, to) {
    return Int32Array.from({length: to.length / 3}, (_, i) => {
        let best = 0, least = Infinity;
        for (let j = 0; j < from.length / 3; j++) {
            const distance = Math.hypot(from[3 * j] - to[3 * i], from[3 * j + 1] - to[3 * i + 1],
                from[3 * j + 2] - to[3 * i + 2]);
            if (distance < least) [best, least] = [j, distance];
        }
        return best;
    });
}

/**
 * El mismo cruce, visto desde atrás.
 * @param {import('./crossings.js').Crossing} crossing
 * @returns {import('./crossings.js').Crossing}
 */
export const fromBehind = ({over, under, overComponent, underComponent, sign}) => (
    {over: under, under: over, overComponent: underComponent, underComponent: overComponent, sign});

/**
 * A qué arco pertenece cada vértice, con la numeración de `arcRelations`.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {import('./crossings.js').Crossing[]} crossings
 */
function arcOfVertices(knot, crossings) {
    const arcs = new Int32Array(knot.vertexCount);
    let first = 0;
    knot.components.forEach(({start, count}, component) => {
        const cuts = crossings.filter((c) => c.underComponent === component).map((c) => c.under).sort((a, b) => a - b);
        const own = Math.max(1, cuts.length);
        for (let vertex = start, passed = 0; vertex < start + count; vertex++) {
            while (passed < cuts.length && cuts[passed] < vertex) passed++;
            arcs[vertex] = first + (passed + own - 1) % own;
        }
        first += own;
    });
    return arcs;
}

/**
 * El número que más se repite entre los vértices de cada arco, y cuántas veces.
 * @param {Int32Array} arcs — el de cada vértice
 * @param {Int32Array} vertices — su número
 * @param {number} arcCount
 * @returns {{value: number, size: number}[]}
 */
function votes(arcs, vertices, arcCount) {
    const counts = Array.from({length: arcCount}, () => new Map());
    arcs.forEach((arc, i) => {
        if (vertices[i] !== UNKNOWN) counts[arc].set(vertices[i], (counts[arc].get(vertices[i]) ?? 0) + 1);
    });
    return counts.map((count) => {
        let value = UNKNOWN, size = 0;
        for (const [candidate, times] of count) if (times > size) [value, size] = [candidate, times];
        return {value, size};
    });
}

/**
 * Los números de un diagrama según los de antes: primero los de los arcos con más votos, y con ellos se deducen otros.
 * @param {ReturnType<typeof arcRelations>} diagram
 * @param {number} modulus
 * @param {{value: number, size: number}[]} candidates — por arco
 * @returns {number[]|null} null si faltan datos, o si algún cruce no cumple
 */
function carriedValues({relations, arcCount}, modulus, candidates) {
    const values = new Array(arcCount).fill(null);
    const required = (over, other) => wrap(2 * values[over] - values[other], modulus);
    const deduce = () => {
        for (let isNew = true; isNew;) {
            isNew = false;
            for (const {over, incoming, outgoing} of relations) {
                if (values[over] === null || (values[incoming] === null) === (values[outgoing] === null)) continue;
                if (values[outgoing] === null) values[outgoing] = required(over, incoming);
                else values[incoming] = required(over, outgoing);
                isNew = true;
            }
        }
    };
    for (const arc of [...candidates.keys()].sort((a, b) => candidates[b].size - candidates[a].size)) {
        if (values[arc] !== null) continue;
        if (candidates[arc].value === UNKNOWN) return null;
        values[arc] = candidates[arc].value;
        deduce();
    }
    return relations.every(({
                                over,
                                incoming,
                                outgoing
                            }) => values[outgoing] === required(over, incoming)) ? values : null;
}

/**
 * Lo que más se movió un vértice.
 * @param {Float64Array} from — xyz de cada uno
 * @param {Float64Array} to
 */
function farthest(from, to) {
    let most = 0;
    for (let o = 0; o < to.length; o += 3) {
        most = Math.max(most, Math.hypot(to[o] - from[o], to[o + 1] - from[o + 1], to[o + 2] - from[o + 2]));
    }
    return most;
}

/**
 * Las posiciones a una parte del camino.
 * @param {Float64Array} from
 * @param {Float64Array} to
 * @param {number} part — 0..1
 */
const between = (from, to, part) => from.map((v, i) => v + (to[i] - v) * part);
