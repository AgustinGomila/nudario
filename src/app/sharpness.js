/**
 * Sharpness — Con cuántos píxeles se dibuja. Si la placa de video no llega, con menos mientras la imagen se mueve, y
 * con todos apenas queda quieta.
 *
 * Cuánto tarda la placa no se puede saber sin esperarla, y eso haría más lento cada cuadro. Por eso se prueba: si los
 * cuadros son largos y el procesador no está ocupado, se dibuja con pocos. Si no se ganó fluidez, la culpa era de otro
 * y vuelve a todos; si se ganó, busca la mayor resolución que alcanza.
 */

/** Partes de los píxeles, a lo ancho y a lo alto: todos, y las que se prueban. Con menos se ve borroso. */
const FULL = 1, MIDDLE = 0.8, LOW = 0.65;
/** Cada cuánto se decide, con el promedio de los cuadros que hubo. */
const WINDOW_MS = 600;
/** Desde cuánto dura un cuadro para decir que no llega a 60 por segundo. */
const SLOW_MS = 18.5;
/** Uno más largo es una pausa, y no cuenta. */
const PAUSE_MS = 250;
/** Los primeros con otro tamaño no cuentan: la placa reserva lugar. */
const SKIPPED_FRAMES = 3;
/** Desde qué parte del cuadro, si la usa el procesador, lo que demora es él. */
const BUSY = 0.8;
/** En cuánto tienen que quedar los cuadros para que valga la pena, y cuánto pueden perder con más píxeles. */
const WORTH = 0.9, ALIKE = 1.06;
/** Cuánto tiene que durar un movimiento para bajar la resolución, y cuánto quieta la imagen para subirla. */
const MOVING_MS = 200, STILL_MS = 250;
/** Cuánto se espera después de una prueba que salió mal; cada vez, el doble. */
const PATIENCE_MS = 15_000;
/** Cuántos promedios se recuerdan. */
const MOST_TRIALS = 12;

/**
 * Un promedio de los que se usan para decidir.
 * @typedef {Object} Trial
 * @property {number} resolution — con cuál se dibujaba
 * @property {number} interval — milisegundos entre cuadros
 * @property {number} busy — ídem, los que trabajó la app
 */

export class Sharpness {
    constructor() {
        this.reset();
    }

    /** Se va a ver otra cosa: lo que se sabía no sirve. */
    reset() {
        /** La que conviene en movimiento. */
        this._chosen = FULL;
        /** Lo que duraban los cuadros antes de la prueba que está en curso; null: ninguna. @type {number|null} */
        this._before = null;
        /** Ya se encontró la que alcanza. */
        this._isFound = false;
        this._patience = PATIENCE_MS;
        this._wait = 0;
        this._moved = 0;
        this._still = 0;
        this._isMoving = false;
        /** El próximo dibujo es solo para recuperar la nitidez. */
        this._isRefining = false;
        /** Los primeros promedios, para saber por qué se eligió. @type {Trial[]} */
        this.trials = [];
        // Los primeros cuadros tienen además la carga
        this._isWarm = false;
        this._begin();
    }

    /** Empieza a promediar de nuevo. */
    _begin() {
        this._skipped = 0;
        this._frames = 0;
        this._interval = 0;
        this._busy = 0;
    }

    /** Qué parte de los píxeles usar en este cuadro, a lo ancho y a lo alto. */
    get resolution() {
        return this._isMoving ? this._chosen : FULL;
    }

    /**
     * Cómo fue un cuadro.
     * @param {Object} frame
     * @param {number} frame.interval — milisegundos hasta el siguiente
     * @param {number} frame.busy — los que trabajó la app
     * @param {boolean} frame.isDrawn — algo cambió, y se dibujó
     */
    add({interval, busy, isDrawn}) {
        this._wait = Math.max(0, this._wait - interval);
        const hasMoved = isDrawn && !this._isRefining;
        this._isRefining = false;
        if (hasMoved) {
            this._still = 0;
            this._moved += interval;
            if (!this._isMoving && this._moved >= MOVING_MS) {
                this._isMoving = true;
                this._begin();
                return;
            }
        } else {
            this._still += interval;
            if (this._still >= STILL_MS) {
                this._isRefining = this.resolution < FULL;
                this._isMoving = false;
                this._moved = 0;
            }
        }
        if (!this._isMoving || interval > PAUSE_MS || this._skipped++ < SKIPPED_FRAMES) return;
        this._frames++;
        this._interval += interval;
        this._busy += busy;
        if (this._interval < WINDOW_MS) return;
        const mean = {interval: this._interval / this._frames, busy: this._busy / this._frames};
        const {_isWarm: isWarm} = this;
        this._isWarm = true;
        if (this.trials.length < MOST_TRIALS) this.trials.push({resolution: this._chosen, ...mean});
        this._begin();
        if (isWarm) this._decide(mean);
    }

    /** @param {{interval: number, busy: number}} mean — milisegundos */
    _decide({interval, busy}) {
        if (this._isFound) return;
        if (this._before === null) {
            if (this._wait > 0 || interval < SLOW_MS || busy > BUSY * interval) return;
            this._before = interval;
            this._chosen = LOW;
        } else if (this._chosen === LOW) {
            if (interval > WORTH * this._before) {
                this._chosen = FULL;
                this._before = null;
                this._wait = this._patience;
                this._patience *= 2;
                return;
            }
            // Vale la pena. ¿Alcanza con menos?
            this._before = interval;
            this._chosen = MIDDLE;
        } else {
            if (interval > ALIKE * this._before) this._chosen = LOW;
            this._isFound = true;
        }
    }
}
