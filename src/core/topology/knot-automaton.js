/**
 * knot-automaton.js — El autómata de un diagrama (Louis Kauffman, «Knot Automata», 1994).
 *
 * Cada arco guarda un número módulo N, y cada cruce + pide sale = t · entra + (1 − t) · arriba; los −, lo
 * mismo con el inverso de t. Con t = −1 queda sale = 2 · arriba − entra. En cada paso se corrige un solo
 * cruce de los que no cumplen. Con t = −1, los equilibrios son los coloreos de Fox. Cuántos hay no depende
 * del diagrama. El camino, los pasos y los ciclos sí dependen.
 */

/** El t de los coloreos: es su propio inverso, y no importa el signo de los cruces. */
export const COLORING_T = -1;

/** @enum {string} — cuál se corrige de los cruces que no cumplen: uno al azar, o el primero */
export const RepairOrder = Object.freeze({RANDOM: 'random', FIXED: 'fixed'});

export class KnotAutomaton {
    /**
     * @param {ReturnType<typeof import('./diagram.js').arcRelations>} diagram
     * @param {Object} options
     * @param {number} options.modulus — N, de 2 en adelante
     * @param {string} options.order — RepairOrder
     * @param {number} [options.t] — entero con inverso módulo N
     * @param {() => number} [options.random] — de 0 a 1, como Math.random
     */
    constructor({relations, arcCount}, {modulus, order, t = COLORING_T, random = Math.random}) {
        this._relations = relations;
        /** Lo que multiplica al arco que entra en un cruce + y en uno −. */
        this._factors = {plus: remainder(t, modulus), minus: inverseModulo(t, modulus)};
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
     * @param {{sign: number, over: number, incoming: number}} relation
     */
    _required({sign, over, incoming}) {
        const factor = sign > 0 ? this._factors.plus : this._factors.minus;
        return remainder(factor * this.values[incoming] + (1 - factor) * this.values[over], this.modulus);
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

/**
 * El resto, de 0 a n − 1 aunque el número sea negativo.
 * @param {number} value
 * @param {number} n
 */
function remainder(value, n) {
    return (value % n + n) % n;
}

/**
 * El número que multiplicado por t da 1 módulo n.
 * @param {number} t
 * @param {number} n
 */
function inverseModulo(t, n) {
    for (let candidate = 1; candidate < n; candidate++) if (remainder(t * candidate, n) === 1) return candidate;
    throw new RangeError(`${t} no tiene inverso módulo ${n}`);
}
