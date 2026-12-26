/**
 * knot-automaton.js — El autómata de un diagrama (Louis Kauffman, «Knot Automata», 1994).
 *
 * Cada arco guarda un número módulo N, y cada cruce pide sale = 2 · arriba − entra. En cada paso se
 * corrige un solo cruce de los que no cumplen. Los equilibrios son los coloreos de Fox: cuántos hay no
 * depende del diagrama. El camino, los pasos y los ciclos sí dependen.
 */

/** @enum {string} — cuál se corrige de los cruces que no cumplen: uno al azar, o el primero */
export const RepairOrder = Object.freeze({RANDOM: 'random', FIXED: 'fixed'});

export class KnotAutomaton {
    /**
     * @param {{relations: {over: number, incoming: number, outgoing: number}[], arcCount: number}} diagram — lo que da
     *   `arcRelations`
     * @param {number} modulus — N, de 2 en adelante
     * @param {string} order — RepairOrder
     * @param {() => number} [random] — de 0 a 1, como Math.random
     */
    constructor({relations, arcCount}, modulus, order, random = Math.random) {
        this._relations = relations;
        this._random = random;
        this.modulus = modulus;
        this.order = order;
        this.restart(new Array(arcCount).fill(0));
    }

    /** @param {number[]} values — por arco, de 0 a N − 1 */
    restart(values) {
        this.values = values;
        this.steps = 0;
        /** Cuántos pasos tiene el ciclo en el que entró, o null. Al azar no se sabe: puede salir. */
        this.period = null;
        this._cycleFoundAt = 0;
        this._seen = new Map();
        this._watchCycle();
    }

    /** Un número al azar en cada arco. */
    scramble() {
        this.restart(this.values.map(() => Math.floor(this._random() * this.modulus)));
    }

    /** Por cruce, si no cumple. */
    get broken() {
        return this._relations.map((relation) => this.values[relation.outgoing] !== this._required(relation));
    }

    get balanced() {
        return !this.broken.includes(true);
    }

    get singleValue() {
        return this.values.every((value) => value === this.values[0]);
    }

    /** Si no queda nada nuevo por ver: está en equilibrio, o acaba de completar una vuelta del ciclo. */
    get finished() {
        return this.balanced || (this.period !== null && (this.steps - this._cycleFoundAt) % this.period === 0);
    }

    /**
     * Corrige un cruce.
     * @returns {number|null} cuál, o null si todos cumplen
     */
    step() {
        const candidates = this.broken.flatMap((broken, crossing) => (broken ? [crossing] : []));
        if (candidates.length === 0) return null;
        const chosen = this.order === RepairOrder.FIXED ? 0 : Math.floor(this._random() * candidates.length);
        const crossing = candidates[chosen], relation = this._relations[crossing];
        this.values = this.values.with(relation.outgoing, this._required(relation));
        this.steps++;
        this._watchCycle();
        return crossing;
    }

    /**
     * Lo que tiene que valer el arco que sale de un cruce.
     * @param {{over: number, incoming: number}} relation
     */
    _required({over, incoming}) {
        // Se suma N para que el resto no dé negativo
        return (2 * this.values[over] - this.values[incoming] + this.modulus) % this.modulus;
    }

    /** Con el orden fijo, cada estado lleva siempre al mismo: si uno se repite, es un ciclo. */
    _watchCycle() {
        if (this.order !== RepairOrder.FIXED || this.period !== null) return;
        const key = this.values.join(), before = this._seen.get(key);
        if (before === undefined) {
            this._seen.set(key, this.steps);
        } else if (before < this.steps) {
            this.period = this.steps - before;
            this._cycleFoundAt = this.steps;
        }
    }
}
