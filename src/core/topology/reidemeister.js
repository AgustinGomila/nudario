/**
 * reidemeister.js — Detecta los movimientos de Reidemeister de un diagrama que cambia de a poco.
 *
 * Mientras un nudo se mueve sin cortarse, su diagrama solo puede cambiar de tres maneras:
 *   1: aparece o desaparece un rulo, con un cruce;
 *   2: una hebra pasa por encima de otra, y aparecen o desaparecen dos cruces de signo opuesto;
 *   3: una hebra pasa sobre un cruce de otras dos: hay los mismos cruces, en otro orden.
 *
 * Se comparan los cruces de dos momentos. Cada uno se reconoce por su lugar sobre las cuerdas,
 * que cambia de a poco. Si la diferencia no es un solo movimiento, se mira también el momento
 * intermedio, y así hasta separarlos.
 */

import {shortWay, wrap} from '../geometry/curves.js';
import {findCrossings, nearbySides} from './crossings.js';

/** Cuánto puede correrse un cruce sobre la cuerda, en lados, para seguir siendo el mismo. Menos de 1: ver match(). */
const MAX_SLIDE = 0.75;
/** Tamaño máximo, en lados, de lo que recién aparece: el rulo de 1 o la separación entre los cruces de 2. */
const NEWBORN = 2.5;
/** Veces que se parte un cuadro a la mitad. */
const MAX_DEPTH = 14;

/** @enum {number} — con el número que les da la teoría: un rulo, dos hebras que se cruzan, un triángulo */
export const MoveType = Object.freeze({LOOP: 1, PAIR: 2, TRIANGLE: 3});

/**
 * @typedef {Object} Move
 * @property {number|null} type — MoveType; null: no se pudo separar
 * @property {number} change — cruces que suma (+) o quita (−)
 * @property {number} sign — en LOOP, el signo del cruce; si no, 0
 * @property {number} at — dónde pasó, como posición sobre la curva (vértice + fracción)
 */

export class ReidemeisterTracker {
    /** @param {number[]} direction — hacia el observador. Mirar desde el lado opuesto da los mismos movimientos */
    constructor(direction) {
        this._direction = direction;
        this.forget();
    }

    /** Olvida el último diagrama: el próximo es un punto de partida. */
    forget() {
        this._knot = null;
        this._positions = null;
        this._crossings = [];
    }

    /**
     * @param {import('../knots/knot.js').Knot} knot — el mismo de la vez anterior, movido
     * @returns {Move[]} los movimientos desde la vez anterior, en orden
     */
    update(knot) {
        const crossings = findCrossings(knot, this._direction);
        let moves = [];
        if (knot === this._knot) {
            moves = this._resolve(this._positions, this._crossings, knot.positions, crossings, MAX_DEPTH);
            this._positions.set(knot.positions);
        } else {
            this._knot = knot;
            this._positions = knot.positions.slice();
        }
        this._crossings = crossings;
        return moves;
    }

    /**
     * Explica la diferencia entre dos momentos; si no es un solo movimiento, parte el camino por la mitad.
     * @param {Float64Array} from — posiciones en el primer momento
     * @param {import('./crossings.js').Crossing[]} before — cruces en ese momento
     * @param {Float64Array} to — posiciones en el segundo
     * @param {import('./crossings.js').Crossing[]} after — cruces en ese otro
     * @param {number} depth — cuántas veces más se puede partir
     * @param {Int32Array} [pairs] — los lados que pueden cruzarse entre los dos momentos; si falta, se los busca
     */
    _resolve(from, before, to, after, depth, pairs) {
        const moves = singleMove(this._knot, before, after);
        if (moves) return moves;
        if (depth === 0) {
            const at = (after[0] ?? before[0]).over;
            return [{type: null, change: after.length - before.length, sign: 0, at}];
        }
        // Sirven para todas las mitades: buscarlos cuesta mucho más que mirarlos
        const nearby = pairs ?? nearbySides(this._knot, from, to, this._direction);
        const middle = new Float64Array(from.length);
        for (let i = 0; i < middle.length; i++) middle[i] = (from[i] + to[i]) / 2;
        // Comparte los vecinos y las componentes: solo cambian las posiciones
        const crossings = findCrossings({...this._knot, positions: middle}, this._direction, nearby);
        return [...this._resolve(from, before, middle, crossings, depth - 1, nearby),
            ...this._resolve(middle, crossings, to, after, depth - 1, nearby)];
    }
}

/**
 * @param {import('../knots/knot.js').Knot} knot
 * @param {import('./crossings.js').Crossing[]} before
 * @param {import('./crossings.js').Crossing[]} after
 * @returns {Move[]|null} ninguno o uno; null si no alcanza con uno para explicar la diferencia
 */
function singleMove(knot, before, after) {
    const {pairs, removed, added} = match(knot, before, after);
    const loose = [...removed, ...added], change = added.length - removed.length;
    if (loose.length > 2) return null;
    const swaps = swappedPairs(knot, pairs);
    if (loose.length === 0) {
        if (swaps.length === 0) return [];
        // Los tres cruces de un triángulo se intercambian de a dos, una vez sobre cada hebra
        const corners = new Set(swaps.flat());
        if (swaps.length !== 3 || corners.size !== 3) return null;
        return [{type: MoveType.TRIANGLE, change: 0, sign: 0, at: pairs[swaps[0][0]].after.over}];
    }
    if (swaps.length > 0) return null;
    const [a, b] = loose;
    if (!b) {
        const loop = a.overComponent === a.underComponent
            && Math.abs(slide(knot, a.overComponent, a.over, a.under)) < NEWBORN;
        return loop ? [{type: MoveType.LOOP, change, sign: a.sign, at: a.over}] : null;
    }
    const together = change !== 0 && a.sign !== b.sign
        && a.overComponent === b.overComponent && a.underComponent === b.underComponent
        && Math.abs(slide(knot, a.overComponent, a.over, b.over)) < NEWBORN
        && Math.abs(slide(knot, a.underComponent, a.under, b.under)) < NEWBORN;
    return together ? [{type: MoveType.PAIR, change, sign: 0, at: a.over}] : null;
}

/**
 * Empareja los cruces de los dos momentos, del más parecido al menos.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {import('./crossings.js').Crossing[]} before
 * @param {import('./crossings.js').Crossing[]} after
 */
function match(knot, before, after) {
    const sideOf = ({over, overComponent}, step = 0) => {
        const {start, count} = knot.components[overComponent];
        return start + wrap(Math.floor(over) - start + step, count);
    };
    const candidates = [], places = Map.groupBy(after.keys(), (j) => sideOf(after[j]));
    before.forEach((a, i) => {
        // Lo que se corre menos de un lado sigue en el mismo, o pasa al de al lado
        for (const j of [-1, 0, 1].flatMap((step) => places.get(sideOf(a, step)) ?? [])) {
            const b = after[j];
            if (a.sign !== b.sign || a.underComponent !== b.underComponent) continue;
            const over = slide(knot, a.overComponent, a.over, b.over);
            const under = slide(knot, a.underComponent, a.under, b.under);
            const size = Math.max(Math.abs(over), Math.abs(under));
            if (size < MAX_SLIDE) candidates.push({i, j, over, under, size});
        }
    });
    candidates.sort((p, q) => p.size - q.size);
    const usedBefore = new Set(), usedAfter = new Set(), pairs = [];
    for (const {i, j, over, under} of candidates) {
        if (usedBefore.has(i) || usedAfter.has(j)) continue;
        usedBefore.add(i);
        usedAfter.add(j);
        pairs.push({before: before[i], after: after[j], over, under});
    }
    return {
        pairs, removed: before.filter((_, i) => !usedBefore.has(i)), added: after.filter((_, j) => !usedAfter.has(j)),
    };
}

/**
 * Pares de cruces que cambiaron de orden sobre alguna cuerda, uno por cada vez.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {ReturnType<typeof match>['pairs']} pairs
 */
function swappedPairs(knot, pairs) {
    const swaps = [];
    knot.components.forEach(({count}, component) => {
        const events = [];
        pairs.forEach(({before, over, under}, id) => {
            if (before.overComponent === component) events.push({id, at: before.over, moved: over});
            if (before.underComponent === component) events.push({id, at: before.under, moved: under});
        });
        events.sort((a, b) => a.at - b.at);
        events.forEach((a, k) => {
            for (let ahead = 1; ahead < events.length; ahead++) {
                const b = events[(k + ahead) % events.length], gap = wrap(b.at - a.at, count);
                // Cada uno se corrió menos de MAX_SLIDE: más lejos no pudieron cambiar de orden
                if (gap >= 2 * MAX_SLIDE) break;
                if (gap * (gap + b.moved - a.moved) < 0) swaps.push([a.id, b.id]);
            }
        });
    });
    return swaps;
}

/**
 * Avance con signo de una posición a otra de la misma componente, por el camino corto.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {number} component
 * @param {number} from — vértice + fracción
 * @param {number} to — ídem
 */
function slide(knot, component, from, to) {
    return shortWay(to - from, knot.components[component].count);
}
