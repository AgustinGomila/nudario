/**
 * Trial — Una prueba de un nudo práctico: se lo carga con la cola sostenida, se suelta la cola, y se ve qué pasa.
 *
 * Todo cambia de a poco, como con la mano: un tirón de golpe sacude la cuerda, y puede soltar un nudo que aguantaría.
 */

import {dot} from '../geometry/vectors.js';
import {buildPractical, PracticalKnot} from './practical-knots.js';
import {Rope, TIME_STEP} from './rope.js';

/** @enum {string} — lo que le pasa al nudo */
export const Outcome = Object.freeze({
    /** Sin carga ni nada que mirar. */
    REST: 'rest',
    /** Se corre la cuerda. */
    SLIPS: 'slips',
    /** Quieto, pero con la cola sostenida: todavía no prueba nada. */
    HELD: 'held',
    /** Quieto y con la cola suelta. */
    HOLDS: 'holds',
    /** La cuerda se salió. */
    LOOSE: 'loose',
    /** El tope, sin nadie que tire: sigue atado, o se abre. */
    TIED: 'tied', OPENS: 'opens',
});

/** Fuerza de la mano que sostiene la cola, y la mayor carga que se ofrece. */
export const HAND = 4, MAX_LOAD = 40;
/** Lo que puede cambiar una fuerza en un paso. */
const PULL_RATE = 0.005;
/** Velocidad de la carga, en lados por unidad de tiempo, desde la que se dice que corre; y cuánto se la promedia. */
const SLOW = 0.025, AVERAGE_TIME = 20;
/** Lados que avanza la punta de más antes de decir que la cuerda se salió. */
const CLEAR = 8;
/** Cuerda que queda adentro del tope, en lados: apretado son unos 17, y suelto sin fricción pasa de 50. */
const OPEN_KNOT = 40;

export class Trial {
    /**
     * @param {string} knot — PracticalKnot
     * @param {{friction: number, load: number}} options
     */
    constructor(knot, {friction, load}) {
        const {strands, loads, tails, post, twists} = buildPractical(knot);
        this.knot = knot;
        this.post = post;
        this.rope = new Rope(strands, {post, friction, twists});
        this.load = load;
        /** Si alguien sostiene la cola; en el tope, si se sigue tirando. */
        this.held = true;
        this._loads = loads;
        this._tails = tails;
        this._pulls = loads.map(() => 0);
        this._reach = Math.max(...strands.map(({length}) => length)) + CLEAR;
        this._speed = 0;
        this._advance = this._loadAdvance();
        this._loose = false;
    }

    /** Un tope no sujeta nada: se tira de las dos puntas, y soltarlas es dejar de tirar. */
    get isStopper() {
        return this.knot === PracticalKnot.OVERHAND;
    }

    /** @param {number} friction */
    set friction(friction) {
        this.rope.friction = friction;
    }

    /** @returns {string} Outcome */
    get outcome() {
        if (this._loose) return Outcome.LOOSE;
        if (this.isStopper && !this.held) return this._ropeInside() < OPEN_KNOT ? Outcome.TIED : Outcome.OPENS;
        if (this.load === 0) return Outcome.REST;
        if (Math.abs(this._speed) > SLOW) return Outcome.SLIPS;
        return this.held ? Outcome.HELD : Outcome.HOLDS;
    }

    /** @param {number} steps */
    advance(steps) {
        if (this._loose) return;
        for (let k = 0; k < steps; k++) {
            this._pull();
            this.rope.step();
        }
        const advance = this._loadAdvance(), time = steps * TIME_STEP;
        // Con signo: si la punta vibra sin avanzar, el promedio da cero
        this._speed += (1 - Math.exp(-time / AVERAGE_TIME)) * ((advance - this._advance) / time - this._speed);
        this._advance = advance;
        this._loose = !this.isStopper && this._loads.some((way, k) => way && dot(this.rope.tip(k), way) > this._reach);
    }

    /** Lleva la fuerza de cada punta hacia la que corresponde. */
    _pull() {
        this._pulls.forEach((pull, k) => {
            const target = this._targetPull(k), way = this._loads[k] ?? this._tails[k];
            const next = pull + Math.max(-PULL_RATE, Math.min(PULL_RATE, target - pull));
            this._pulls[k] = next;
            this.rope.pulls[k] = next > 0 ? way.map((v) => v * next) : null;
        });
    }

    /** @param {number} end */
    _targetPull(end) {
        if (this._loads[end]) return this.isStopper && !this.held ? 0 : this.load;
        // Nadie sostiene la cola con más fuerza que la carga: la arrastraría
        return this.held ? Math.min(HAND, this.load) : 0;
    }

    /** Lo que avanzaron las puntas cargadas hacia donde se tira. */
    _loadAdvance() {
        return this._loads.reduce((sum, way, k) => sum + (way ? dot(this.rope.tip(k), way) : 0), 0);
    }

    /** En un tope: el largo de cuerda que no está estirado de punta a punta. */
    _ropeInside() {
        const [a, b] = [this.rope.tip(0), this.rope.tip(1)];
        return this.rope.count - 1 - Math.hypot(...a.map((v, c) => v - b[c]));
    }
}
