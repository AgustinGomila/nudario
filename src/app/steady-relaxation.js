/**
 * SteadyRelaxation — Una relajación que avanza según su propio reloj, y no por cuadro: es la que corre en otro hilo.
 */

import {FRAMES_PER_SECOND, Pacer} from '../core/pace.js';
import {Relaxation} from './knot-modes.js';

/** Cada cuánto deja lugar para recibir mensajes, en milisegundos. */
const TURN_MS = 6;
/** Lo que no llegó a dar en este tiempo no se recupera: si no, un equipo lento quedaría siempre corriendo de atrás. */
const MAX_LAG_MS = 50;

export class SteadyRelaxation {
    /**
     * @param {Object} start
     * @param {ReturnType<Relaxation['save']>} start.state — desde dónde sigue
     * @param {import('./knot-modes.js').Rope} start.rope
     * @param {number} start.stepsPerFrame — cada 1/60 s
     * @param {() => number} [now] — milisegundos
     */
    constructor({state, rope, stepsPerFrame}, now = () => performance.now()) {
        this._relaxation = Relaxation.restore(state);
        this._rope = rope;
        this._stepsPerFrame = stepsPerFrame;
        this._now = now;
        this._last = now();
        this._pacer = new Pacer();
        /** Los que tocaban y todavía no dio. */
        this._left = 0;
        /** Milisegundos que lleva simulando. */
        this.busy = 0;
    }

    get steps() {
        return this._relaxation.steps;
    }

    /** @returns {Float64Array} xyz de cada vértice; cambia con cada paso */
    get positions() {
        return this._relaxation.knot.positions;
    }

    /** Da los pasos que tocan, o los que entren en un turno. @returns {boolean} si quedaron pasos por dar */
    advance() {
        const {_now: now, _stepsPerFrame: stepsPerFrame} = this, start = now(), {steps} = this;
        const frames = (start - this._last) * FRAMES_PER_SECOND / 1000, most = MAX_LAG_MS * FRAMES_PER_SECOND / 1000;
        this._last = start;
        const due = this._left + this._pacer.due(stepsPerFrame * Math.min(most, frames));
        this._left = Math.min(Math.round(stepsPerFrame * most), due);
        if (this._left === 0) return false;
        this._relaxation.advance({maxSteps: this._left, deadline: start + TURN_MS, now, frames}, true, this._rope);
        this.busy += now() - start;
        this._left = Math.max(0, this._left - (this.steps - steps));
        return this._left > 0;
    }
}
