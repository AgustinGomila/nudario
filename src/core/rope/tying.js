/**
 * Tying — Atar un nudo práctico paso a paso.
 *
 * La punta recorre el camino del nudo terminado, y el resto de la cuerda la sigue por el mismo lugar, como una víbora.
 * Ese camino no se corta a sí mismo, así que en ningún momento una hebra atraviesa a otra. Al final la cuerda está
 * justo donde empieza la prueba (trial.js): se la puede cargar sin ningún salto.
 */

import {buildPractical, PracticalKnot} from './practical-knots.js';
import {Rope} from './rope.js';

/** En el último paso, la punta llega al final. */
const END = Infinity;
/**
 * Dónde se detiene la punta en cada paso: a cuántos lados del comienzo del camino. En el primero todavía no hizo nada.
 * Si las dos cuerdas no van a la par, hay un lugar para cada una. Cada paso tiene su texto en STRINGS.practical.knots.
 * @type {Readonly<Record<string, readonly (number|readonly number[])[]>>}
 */
export const STOPS = Object.freeze({
    [PracticalKnot.REEF]: Object.freeze([20, 42, 66, END]),
    [PracticalKnot.GRANNY]: Object.freeze([20, 42, 66, END]),
    [PracticalKnot.THIEF]: Object.freeze([[20, 20], [END, 20], [END, 42], [END, END]]),
    [PracticalKnot.GRIEF]: Object.freeze([[20, 20], [END, 20], [END, 42], [END, END]]),
    [PracticalKnot.SHEET]: Object.freeze([[12, 16], [END, 16], [END, 31], [END, 60], [END, END]]),
    [PracticalKnot.FISHERMAN]: Object.freeze([[34, 23], [96, 23], [END, 23], [END, END]]),
    [PracticalKnot.ZEPPELIN]: Object.freeze([[20, 20], [54, 20], [54, 54], [END, 54], [END, END]]),
    [PracticalKnot.BUTTERFLY]: Object.freeze([[18, 18], [42, 42], [66, 66], [END, END]]),
    [PracticalKnot.CARRICK]: Object.freeze([[20, 20], [END, 20], [END, 68], [END, END]]),
    [PracticalKnot.CLOVE]: Object.freeze([14, 44, 62, 84, END]),
    [PracticalKnot.COW]: Object.freeze([12, 46, 64, 94, END]),
    [PracticalKnot.CONSTRICTOR]: Object.freeze([14, 47, 66, 90, END]),
    [PracticalKnot.TURNS]: Object.freeze([14, 46, 78, END]),
    [PracticalKnot.HALF_HITCHES]: Object.freeze([40, 92, 108, 138, END]),
    [PracticalKnot.NOOSE]: Object.freeze([40, 97, 118, 143, END]),
    [PracticalKnot.BOWLINE]: Object.freeze([26, 66, 130, 154, 171, END]),
    [PracticalKnot.EIGHT_LOOP]: Object.freeze([12, 126, 166, 232, END]),
    [PracticalKnot.OVERHAND]: Object.freeze([45, 106, 129, END]),
    [PracticalKnot.EIGHT]: Object.freeze([32, 92, 130, 149, END]),
    [PracticalKnot.PRUSIK]: Object.freeze([29, 68, 84, 117, END]),
    [PracticalKnot.KLEMHEIST]: Object.freeze([46, 76, 97, 125, END]),
    [PracticalKnot.TAUT_LINE]: Object.freeze([40, 72, 110, 122, END]),
});

/** La que se pinta con el último color. */
export const FULL_TENSION = 1;

/** Velocidad de la punta, en lados por segundo: la mayor, y la que le queda al llegar. */
const FASTEST = 18, SLOWEST = 3;
/** Por segundo: cuánto de lo que falta avanza, para que frene al llegar. */
const EASING = 3;

/** Tensión con que se pinta la segunda cuerda, si hay dos: la mitad de la mayor. */
const SECOND_TENSION = FULL_TENSION / 2;

export class Tying {
    /** @param {string} knot — PracticalKnot */
    constructor(knot) {
        const {strands, post, bars, twists} = buildPractical(knot);
        this.knot = knot;
        this.post = post;
        /** Para dibujarla: no se simula. */
        this.rope = new Rope(strands, {post, bars, twists});
        // Nadie tira: sirve para que la segunda cuerda se vea de otro color
        this.rope.tension.set(this.rope.tension.map((_, edge) => this.rope.strandOf[edge] * SECOND_TENSION));
        this._paths = strands;
        /** Por paso y por cuerda. */
        this._stops = STOPS[knot].map((stop) => (
            strands.map(({length}, k) => Math.min(Array.isArray(stop) ? stop[k] : stop, length - 1))));
        /** El paso que se muestra, o hacia el que va la punta. */
        this.step = 0;
        this._place(this._stops[0]);
    }

    get stepCount() {
        return this._stops.length;
    }

    get isLast() {
        return this.step === this.stepCount - 1;
    }

    /** Si la punta todavía no llegó. */
    get isMoving() {
        return this._tips.some((tip, k) => tip !== this._stops[this.step][k]);
    }

    /** @param {number} step — desde 0; también puede ser uno anterior */
    goTo(step) {
        this.step = Math.max(0, Math.min(this.stepCount - 1, step));
    }

    /** Va directo adonde termina el paso, sin mostrar el camino. */
    finishStep() {
        this._place(this._stops[this.step]);
    }

    /** @param {number} seconds */
    advance(seconds) {
        this._place(this._stops[this.step].map((stop, k) => {
            const left = stop - this._tips[k], far = Math.abs(left);
            const stride = seconds * Math.max(SLOWEST, Math.min(FASTEST, EASING * far));
            return stride < far ? this._tips[k] + Math.sign(left) * stride : stop;
        }));
    }

    /**
     * Ubica la cuerda. Lo que todavía no entró al camino espera en línea recta, antes del comienzo.
     * @param {number[]} tips — por dónde va la punta de cada cuerda
     */
    _place(tips) {
        const {positions, ends} = this.rope;
        this._tips = tips;
        this._paths.forEach((path, k) => {
            const behind = path.length - 1 - tips[k];
            path.forEach((_, i) => {
                const at = i - behind, from = Math.max(0, Math.min(path.length - 2, Math.floor(at))), t = at - from;
                for (let c = 0; c < 3; c++) {
                    // Con t negativo sigue la recta del primer lado, hacia atrás
                    positions[3 * (ends[2 * k] + i) + c] = path[from][c] + t * (path[from + 1][c] - path[from][c]);
                }
            });
        });
    }
}
