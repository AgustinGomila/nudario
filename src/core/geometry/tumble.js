/**
 * tumble.js — Dar tumbos: un giro cuyo eje también se mueve, para que un cuerpo muestre todas sus caras.
 *
 * Son tres giros a la vez, como los de un trompo que además se da vuelta: sobre el eje elegido, el del cuerpo que al
 * comienzo coincide con él, y uno que los separa. Con dos quedarían siempre caras sin mostrar; con tres, y ritmos que
 * nunca se repiten juntos, tarde o temprano se ven todas.
 */

import {rotateVectors} from './rotation.js';
import {axisVector, cross, unit} from './vectors.js';

/**
 * A qué ritmo va cada uno respecto del primero. Ninguna suma de vueltas enteras los junta. Son, entre los que se
 * probaron, los que muestran todo antes; con el tercero más rápido, el eje da volantazos.
 */
const TILT = Math.SQRT1_2, SPIN = 1 / Math.sqrt(3);

export class Tumble {
    constructor() {
        /** Lo que lleva girado el primero, en radianes. */
        this._phase = 0;
    }

    /**
     * Avanza.
     * @param {number[]} axis — el elegido, unitario
     * @param {number} angle — cuánto gira el cuerpo en total, en radianes
     * @returns {number[]} sobre qué eje, unitario
     */
    turn(axis, angle) {
        const least = axis.map(Math.abs).indexOf(Math.min(...axis.map(Math.abs)));
        const tilted = Float64Array.from(unit(cross(axis, axisVector(least)))), own = Float64Array.from(axis);
        rotateVectors(own, [...tilted], TILT * this._phase);
        for (const vector of [tilted, own]) rotateVectors(vector, axis, this._phase);
        const sum = axis.map((v, c) => v + TILT * tilted[c] + SPIN * own[c]);
        // La suma cambia de largo: el ritmo se acomoda para que la velocidad sea siempre la pedida
        this._phase += angle / Math.hypot(...sum);
        return unit(sum);
    }
}
