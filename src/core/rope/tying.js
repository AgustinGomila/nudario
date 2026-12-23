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
 * Cada paso tiene su texto en STRINGS.practical.knots.
 * @type {Readonly<Record<string, readonly number[]>>}
 */
export const STOPS = Object.freeze({
    [PracticalKnot.REEF]: Object.freeze([20, 42, 66, END]),
    [PracticalKnot.GRANNY]: Object.freeze([20, 42, 66, END]),
    [PracticalKnot.CLOVE]: Object.freeze([14, 44, 62, 84, END]),
    [PracticalKnot.TURNS]: Object.freeze([14, 46, 78, END]),
    [PracticalKnot.NOOSE]: Object.freeze([40, 97, 118, 143, END]),
    [PracticalKnot.BOWLINE]: Object.freeze([26, 66, 130, 154, 171, END]),
    [PracticalKnot.OVERHAND]: Object.freeze([45, 106, 129, END]),
    [PracticalKnot.EIGHT]: Object.freeze([32, 92, 130, 149, END]),
    [PracticalKnot.PRUSIK]: Object.freeze([29, 68, 84, 117, END]),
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
        this._stops = STOPS[knot].map((stop) => Math.min(stop, strands[0].length - 1));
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
        return this._tip !== this._stops[this.step];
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
        const left = this._stops[this.step] - this._tip, far = Math.abs(left);
        const stride = seconds * Math.max(SLOWEST, Math.min(FASTEST, EASING * far));
        this._place(stride < far ? this._tip + Math.sign(left) * stride : this._stops[this.step]);
    }

    /**
     * Ubica la cuerda. Lo que todavía no entró al camino espera en línea recta, antes del comienzo.
     * @param {number} tip — por dónde va la punta de cada cuerda
     */
    _place(tip) {
        const {positions, ends} = this.rope;
        this._tip = tip;
        this._paths.forEach((path, k) => {
            const behind = path.length - 1 - tip;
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
