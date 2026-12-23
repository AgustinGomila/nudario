/**
 * Trial — Una prueba de un nudo práctico: se lo carga con la cola sostenida, se suelta la cola, y se ve qué pasa.
 *
 * Todo cambia de a poco, como con la mano: un tirón de golpe sacude la cuerda, y puede soltar un nudo que aguantaría.
 */

import {dot} from '../geometry/vectors.js';
import {buildPractical, POST_HALF_HEIGHT, PracticalKnot} from './practical-knots.js';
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
    /** El Prusik, sin carga: la mano lo corre. */
    SLIDES: 'slides',
});

/** Fuerza de la mano, que sostiene la cola o empuja el nudo, y la mayor carga que se ofrece. */
export const HAND = 4, MAX_LOAD = 40;
/** Lo que puede cambiar una fuerza en un paso. */
const PULL_RATE = 0.005;
/** Velocidad de la carga, en lados por unidad de tiempo, desde la que se dice que corre; y cuánto se la promedia. */
const SLOW = 0.025, AVERAGE_TIME = 20;
/** Lados que avanza la punta de más antes de decir que la cuerda se salió. */
const CLEAR = 8;
/** Cuerda que queda adentro del tope, en lados: atado son menos de 40, y abierto pasa de 55. */
const OPEN_KNOT = 48;
/** Lo que sube la mano al Prusik cada vez, hasta qué altura, y cuánto se tiene que mover para decir que corre. */
const PUSH_STRIDE = 8, PUSH_END = 14, MOVED = 1;
/** A esta distancia del final ya no hay lugar para otro empujón. */
const NO_ROOM = 4;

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
        /** Si alguien sostiene la cola; en el tope, si se sigue tirando; en el Prusik, si está la carga puesta. */
        this.held = true;
        this._loads = loads;
        this._tails = tails;
        this._pulls = loads.map(() => 0);
        this._reach = Math.max(...strands.map(({length}) => length)) + CLEAR;
        this._speed = 0;
        this._advance = this._loadAdvance();
        this._loose = false;
        /** Del Prusik, mientras se lo empuja: desde qué altura, si ya se movió, y si llegó. */
        this._pushed = null;
    }

    /** Un tope no sujeta nada: se tira de las dos puntas, y soltarlas es dejar de tirar. */
    get isStopper() {
        return this.knot === PracticalKnot.OVERHAND || this.knot === PracticalKnot.EIGHT;
    }

    /** El Prusik no tiene cola que soltar: se le quita la carga, y se lo empuja a lo largo de la cuerda gruesa. */
    get isGrip() {
        return this.knot === PracticalKnot.PRUSIK;
    }

    /** El Prusik llegó arriba: no queda lugar para empujarlo otra vez. */
    get isAtTop() {
        return this.isGrip && this.held && this.rope.heightAtPost > PUSH_END - NO_ROOM;
    }

    /** @param {number} friction */
    set friction(friction) {
        this.rope.friction = friction;
    }

    /** @returns {string} Outcome */
    get outcome() {
        if (this._loose) return Outcome.LOOSE;
        if (this.isStopper && !this.held) return this._ropeInside() < OPEN_KNOT ? Outcome.TIED : Outcome.OPENS;
        if (this.isGrip && !this.held) return this._pushed?.moved ? Outcome.SLIDES : Outcome.REST;
        if (this.load === 0) return Outcome.REST;
        if (Math.abs(this._speed) > SLOW) return Outcome.SLIPS;
        return this.held && !this.isGrip ? Outcome.HELD : Outcome.HOLDS;
    }

    /** @param {number} steps */
    advance(steps) {
        if (this._loose) return;
        if (this.isGrip) this._push();
        // La mano lo sostiene donde llegó: suelto, las vueltas se abrirían solas
        if (this._pushed?.arrived) return;
        for (let k = 0; k < steps; k++) {
            this._pull();
            this.rope.step();
        }
        const advance = this._loadAdvance(), time = steps * TIME_STEP;
        // Con signo: si la punta vibra sin avanzar, el promedio da cero
        this._speed += (1 - Math.exp(-time / AVERAGE_TIME)) * ((advance - this._advance) / time - this._speed);
        this._advance = advance;
        this._loose = this.isGrip ? Math.abs(this.rope.heightAtPost) > POST_HALF_HEIGHT
            : !this.isStopper && this._loads.some((way, k) => way && dot(this.rope.tip(k), way) > this._reach);
    }

    /**
     * Sin carga, empuja el Prusik un tramo hacia arriba, y ahí lo sostiene. Hacia abajo, del lado de la carga, también
     * corre, pero al volver a cargarlo resbala bastante antes de trabarse.
     */
    _push() {
        this.rope.push = 0;
        if (this.held) {
            this._pushed = null;
            return;
        }
        const height = this.rope.heightAtPost;
        this._pushed ??= {from: height, moved: false, arrived: false};
        const {from} = this._pushed;
        this._pushed.moved ||= height > from + MOVED;
        this._pushed.arrived ||= height > Math.min(from + PUSH_STRIDE, PUSH_END);
        // La carga se quita de a poco, y recién después se empuja
        if (this._pulls.every((pull) => pull === 0)) this.rope.push = HAND;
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
        if (this._loads[end]) return (this.isStopper || this.isGrip) && !this.held ? 0 : this.load;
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
