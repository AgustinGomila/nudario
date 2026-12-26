/**
 * equilibrium-search.js — El autómata de knot-automaton.js buscando otro equilibrio, a un ritmo que se pueda seguir.
 *
 * Empieza despacio y va cada vez más rápido: según el diagrama tarda uno o miles de pasos. Como puede no llegar nunca,
 * tiene un límite. Si no llegó, queda un equilibrio calculado.
 */

import {KnotAutomaton, RepairOrder} from './knot-automaton.js';

/** Pasos por segundo del comienzo: se los ve de a uno. */
const FIRST_RATE = 8;
/** Lo que dura, como mucho, en segundos. */
const MAX_SECONDS = 6;
/** Los pasos que da en ese tiempo. */
const MAX_STEPS = 2000;
/** Con qué potencia del tiempo se acelera. */
const RUSH = 4;

export class EquilibriumSearch {
    /**
     * @param {ReturnType<typeof import('./diagram.js').arcRelations>} diagram
     * @param {Object} options
     * @param {number} options.modulus
     * @param {number[]} options.values — por arco, los del comienzo
     * @param {number[]} options.fallback — un equilibrio, por si no llega a ninguno
     * @param {() => number} options.random — de 0 a 1, como Math.random
     */
    constructor(diagram, {modulus, values, fallback, random}) {
        this._automaton = new KnotAutomaton(diagram, {modulus, order: RepairOrder.RANDOM, random});
        this._automaton.restart(values);
        this._fallback = fallback;
        this._seconds = 0;
        /** Se terminó el tiempo sin que llegara a un equilibrio. */
        this.gaveUp = false;
    }

    /** @returns {number[]} por arco */
    get values() {
        return this.gaveUp ? this._fallback : this._automaton.values;
    }

    /** Cuántos cruces no cumplen. */
    get broken() {
        return this.gaveUp ? 0 : this._automaton.broken.filter(Boolean).length;
    }

    get finished() {
        return this.gaveUp || this._automaton.balanced;
    }

    /** @param {number} seconds — cuánto tiempo pasó */
    advance(seconds) {
        this._seconds = Math.min(MAX_SECONDS, this._seconds + seconds);
        const rest = MAX_STEPS - FIRST_RATE * MAX_SECONDS;
        this._stepUntil(FIRST_RATE * this._seconds + rest * (this._seconds / MAX_SECONDS) ** RUSH);
    }

    /** Termina ahora mismo. */
    settle() {
        this._stepUntil(MAX_STEPS);
    }

    /** @param {number} steps — desde el comienzo */
    _stepUntil(steps) {
        const automaton = this._automaton;
        for (let left = Math.floor(steps) - automaton.steps; left > 0; left--) if (automaton.step() === null) break;
        if (automaton.steps >= MAX_STEPS && !automaton.balanced) this.gaveUp = true;
    }
}
