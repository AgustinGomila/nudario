/**
 * pace.js — Que todo vaya a la misma velocidad en cualquier monitor. Lo que se dice «por cuadro» es por cuadro de
 * 1/60 s: uno de verdad puede valer por menos, en un monitor más rápido, o por más, si la máquina no llega.
 */

export const FRAMES_PER_SECOND = 60;

/**
 * Qué parte del camino se hace en varios cuadros, o en parte de uno, si en cada cuadro se hace siempre la misma.
 * @param {number} fraction — en un cuadro
 * @param {number} frames
 */
export const approach = (fraction, frames) => 1 - (1 - fraction) ** frames;

/** Convierte cantidades con decimales en enteras, sin perder lo que sobra: a 144 Hz, 2,5 pasos por cuadro son 2 o 3. */
export class Pacer {
    constructor() {
        this._owed = 0;
    }

    /**
     * @param {number} amount — lo que toca ahora
     * @returns {number} cuántos dar
     */
    due(amount) {
        this._owed += amount;
        // Redondea al más cercano: con cuadros casi parejos, da siempre lo mismo
        const whole = Math.max(0, Math.round(this._owed));
        this._owed -= whole;
        return whole;
    }

    /** Lo que quedó pendiente ya no cuenta. */
    forget() {
        this._owed = 0;
    }
}
