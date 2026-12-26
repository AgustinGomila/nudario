/**
 * SimulationBudget — Cuánto tiempo de cada cuadro se le da a la relajación.
 *
 * Lo normal deja lugar para dibujar a 60 cuadros por segundo. En un equipo que igual no llega, cortar ahí no sirve: el
 * cuadro dura dos o tres refrescos de la pantalla y sobra tiempo al final. Ese tiempo se usa para dar más pasos.
 *
 * Que sobre no es seguro, porque el navegador también trabaja en lo suyo. Por eso se prueba: si los cuadros se alargan,
 * vuelve a lo normal y espera un rato antes de probar de nuevo.
 */

/** Lo normal, en milisegundos: deja lugar para dibujar a 60 cuadros por segundo. */
export const FRAME_BUDGET_MS = 9;
/** Cada cuánto se decide, con el promedio de los cuadros que hubo. */
const WINDOW_MS = 600;
/** Menos cuadros que estos no dicen nada. */
const LEAST_FRAMES = 6;
/** Desde cuánto dura un cuadro para decir que no llega a 60 por segundo. */
const SLOW_MS = 21;
/** Uno más largo es una pausa, y no cuenta. */
const PAUSE_MS = 250;
/** Lo que se deja libre en cada cuadro para el navegador. */
const RESERVE_MS = 4;
/** Agrandarlo menos que esto no se nota. */
const LEAST_RAISE_MS = 1;
/** Cuánto pueden alargarse los cuadros para que se dé por bien. */
const TOLERANCE = 1.12;
/** Cuánto se espera después de una prueba que salió mal. */
const PATIENCE_MS = 15_000;

export class SimulationBudget {
    constructor() {
        this.reset();
    }

    /** Es otro nudo: lo que se sabía no sirve. */
    reset() {
        /** Milisegundos para el próximo cuadro. */
        this.ms = FRAME_BUDGET_MS;
        /** Cuánto duraban los cuadros antes de agrandarlo; null: está en lo normal. @type {number|null} */
        this._before = null;
        this._wait = 0;
        // Los primeros cuadros tienen además la carga del nudo
        this._isWarm = false;
        this._begin();
    }

    /** Empieza a promediar de nuevo. */
    _begin() {
        this._frames = 0;
        this._interval = 0;
        this._busy = 0;
        this._simulation = 0;
        this._steps = 0;
    }

    /**
     * Cómo fue un cuadro.
     * @param {Object} frame
     * @param {number} frame.interval — milisegundos hasta el siguiente
     * @param {number} frame.busy — los que trabajó la app
     * @param {number} frame.simulation — de esos, los de la relajación
     * @param {number} frame.steps — los que dio
     */
    add({interval, busy, simulation, steps}) {
        if (interval > PAUSE_MS) return;
        this._frames++;
        this._interval += interval;
        this._busy += busy;
        this._simulation += simulation;
        this._steps += steps;
        if (this._interval < WINDOW_MS || this._frames < LEAST_FRAMES) return;
        const {_frames: frames, _isWarm: isWarm} = this;
        this._wait = Math.max(0, this._wait - this._interval);
        const mean = {
            interval: this._interval / frames, busy: this._busy / frames, simulation: this._simulation / frames,
            step: this._simulation / Math.max(1, this._steps),
        };
        this._begin();
        this._isWarm = true;
        if (isWarm) this._decide(mean);
    }

    /** @param {{interval: number, busy: number, simulation: number, step: number}} mean — milisegundos */
    _decide({interval, busy, simulation, step}) {
        if (this._before !== null) {
            if (interval <= TOLERANCE * this._before) return;
            this.ms = FRAME_BUDGET_MS;
            this._before = null;
            this._wait = PATIENCE_MS;
            return;
        }
        // Si no llegó al tope, ya da todos los pasos que tocan
        if (this._wait > 0 || interval < SLOW_MS || simulation < this.ms) return;
        // El último paso empieza antes del tope y termina después
        const raised = simulation + interval - busy - RESERVE_MS - step;
        if (raised < this.ms + LEAST_RAISE_MS) return;
        this.ms = raised;
        this._before = interval;
    }
}
