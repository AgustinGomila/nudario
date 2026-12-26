/**
 * SteadyRelaxation — Una relajación que avanza según su propio reloj, y no por cuadro: es la que corre en otro hilo.
 */

import {FRAMES_PER_SECOND, Pacer} from '../core/pace.js';
import {Relaxation} from './knot-modes.js';

/** Cada cuánto deja lugar para recibir mensajes, en milisegundos. */
const TURN_MS = 6;
/**
 * Los cuadros de 1/60 s que se recuperan si se atrasa: con más, un equipo lento quedaría siempre corriendo de atrás.
 * También arranca con esa ventaja, por lo que la página lo espera.
 */
const MOST_FRAMES = 3;

/**
 * @typedef {Object} SteadyStart
 * @property {ReturnType<Relaxation['save']>} state — desde dónde sigue
 * @property {import('./knot-modes.js').Rope} rope
 * @property {boolean} running — en pausa solo se mueve por los tirones
 * @property {number} stepsPerFrame — cada 1/60 s
 */

export class SteadyRelaxation {
    /**
     * @param {SteadyStart} start
     * @param {() => number} [now] — milisegundos
     */
    constructor({state, rope, running, stepsPerFrame}, now = () => performance.now()) {
        this._relaxation = Relaxation.restore(state);
        this._rope = rope;
        this._running = running;
        this._stepsPerFrame = stepsPerFrame;
        this._now = now;
        this._last = now();
        this._pacer = new Pacer();
        /** Los que tocan y todavía no dio. */
        this._left = MOST_FRAMES * stepsPerFrame;
        /** Milisegundos que lleva simulando. */
        this.busy = 0;
    }

    get steps() {
        return this._relaxation.steps;
    }

    /** Todavía se mueve. */
    get isActive() {
        return this._relaxation.active(this._running);
    }

    /** Está volviendo al centro. */
    get isGliding() {
        return this._relaxation.gliding;
    }

    /** Hace lo que quiere la mano. @param {import('./knot-modes.js').Hand} hand */
    touch(hand) {
        this._relaxation.touch(hand);
    }

    /** Cómo está ahora. */
    progress() {
        return this._relaxation.progress();
    }

    /** Da los pasos que tocan, o los que entren en un turno. @returns {boolean} si quedaron pasos por dar */
    advance() {
        const {_now: now, _stepsPerFrame: stepsPerFrame} = this, start = now(), {steps} = this;
        const frames = Math.min(MOST_FRAMES, (start - this._last) * FRAMES_PER_SECOND / 1000);
        this._last = start;
        this._left = Math.min(MOST_FRAMES * stepsPerFrame, this._left + this._pacer.due(stepsPerFrame * frames));
        this._relaxation.advance({
            maxSteps: this._left,
            deadline: start + TURN_MS,
            now,
            frames
        }, this._running, this._rope);
        this.busy += now() - start;
        this._left -= this.steps - steps;
        return this._left > 0 && this.isActive;
    }
}
