/**
 * Trial — Una prueba de un nudo práctico: se lo carga con la cola sostenida, se suelta la cola, y se ve qué pasa.
 *
 * Todo cambia de a poco, como con la mano: un tirón de golpe sacude la cuerda, y puede soltar un nudo que aguantaría.
 */

import {dot} from '../geometry/vectors.js';
import {buildPractical, PracticalKnot, PrusikBar} from './practical-knots.js';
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
    /** Ídem, pero contra la traba de arriba: no pasa. */
    BLOCKED: 'blocked',
    /** El Prusik, con carga: resbaló hasta la traba de abajo, y ella lo sostiene. */
    STOPPED: 'stopped',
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
/** Lo que sube la mano al Prusik cada vez, y cuánto se tiene que mover para decir que corre. */
const PUSH_STRIDE = 8, MOVED = 1;
/** Con cuánta fuerza se ajusta el tensor. Con menos, después de correrlo algunas veces ya no se agarra. */
const SNUG = 8;
/** El tensor: lo que lo corre la mano cada vez, el tiempo que le da, y hasta dónde se lo lleva. */
const SLIDE_STRIDE = 7, SLIDE_TIME = 210, HITCH_NEAR = -13, HITCH_FAR = -23;
/** Contra la traba: si en este tiempo no sube esto, no pasa. */
const BLOCKED_TIME = 40, BLOCKED_RISE = 0.3;
/** Parte de la carga desde la que se dice que la sostiene la traba: menos es una punta que la roza. */
const LEAST_SHARE = 0.05;

export class Trial {
    /**
     * @param {string} knot — PracticalKnot
     * @param {{friction: number, load: number}} options
     */
    constructor(knot, {friction, load}) {
        const {strands, loads, tails, anchor, tightened, post, bars, hitch, twists} = buildPractical(knot);
        this.knot = knot;
        this.post = post;
        this.rope = new Rope(strands, {post, bars, hitch, friction, twists});
        this.load = load;
        /** Si alguien sostiene la cola; en el tope, si se sigue tirando; en el Prusik y el tensor, si está la carga. */
        this.held = true;
        this._loads = loads;
        this._tails = tails;
        this._anchor = anchor;
        this._tightened = Boolean(tightened);
        this._hitch = hitch;
        /** El Prusik y el Klemheist: la cuerda gruesa tiene una traba en cada extremo. */
        this._hasBars = Boolean(bars);
        /** Hacia dónde se corrió el tensor la última vez: 1, hacia el poste. */
        this._way = -1;
        this._pulls = loads.map(() => 0);
        this._reach = Math.max(...strands.map(({length}) => length)) + CLEAR;
        this._speed = 0;
        this._advance = this._loadAdvance();
        this._loose = false;
        /**
         * Del Prusik y el tensor, mientras se los empuja: desde dónde, si ya se movió, si llegó; del primero, si lo
         * frenó la traba de arriba, y del segundo, hacia dónde va.
         */
        this._pushed = null;
    }

    /** Un tope no sujeta nada: se tira de las dos puntas, y soltarlas es dejar de tirar. */
    get isStopper() {
        return this.knot === PracticalKnot.OVERHAND || this.knot === PracticalKnot.EIGHT;
    }

    /** El Prusik y el tensor se prueban al revés: se les quita la carga, y se los empuja a lo largo de la cuerda. */
    get isGrip() {
        return this._hasBars || Boolean(this._hitch);
    }

    /** La fuerza de la mano sobre la cola. Con más que la carga, la arrastraría. */
    get hand() {
        return this._tightened ? this.load : Math.min(HAND, this.load);
    }

    /** @param {number} friction */
    set friction(friction) {
        this.rope.friction = friction;
    }

    /** @returns {string} Outcome */
    get outcome() {
        if (this._loose) return Outcome.LOOSE;
        if (this.isStopper && !this.held) return this._ropeInside() < OPEN_KNOT ? Outcome.TIED : Outcome.OPENS;
        if (this.isGrip && !this.held) {
            return this._pushed?.blocked ? Outcome.BLOCKED : this._pushed?.moved ? Outcome.SLIDES : Outcome.REST;
        }
        if (this.load === 0) return Outcome.REST;
        if (this._isSnugging) return Outcome.HELD;
        if (Math.abs(this._speed) > SLOW) return Outcome.SLIPS;
        if (this.isGrip) return this.barShare > LEAST_SHARE ? Outcome.STOPPED : Outcome.HOLDS;
        return this.held ? Outcome.HELD : Outcome.HOLDS;
    }

    /** Del Prusik: qué parte de la carga sostiene la traba de abajo, de 0 a 1. Lo demás lo hace la fricción. */
    get barShare() {
        const pull = this._pulls.reduce((sum, force) => sum + force, 0);
        if (!this._hasBars || pull <= 0) return 0;
        return Math.min(1, this.rope.barForces[PrusikBar.BOTTOM] / pull);
    }

    /** @param {number} steps */
    advance(steps) {
        if (this._loose) return;
        if (this._hitch) this._slide(steps * TIME_STEP);
        else if (this.isGrip) this._push(steps * TIME_STEP);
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
        // El Prusik no se sale: lo frenan las trabas
        this._loose = !this.isStopper && !this._hasBars
            && this._loads.some((way, k) => way && dot(this.rope.tip(k), way) > this._reach);
    }

    /**
     * Sin carga, empuja el Prusik un tramo hacia arriba, y ahí lo sostiene. Hacia abajo, del lado de la carga, también
     * corre, pero al volver a cargarlo resbala bastante antes de trabarse.
     * @param {number} time — el que va a pasar
     */
    _push(time) {
        this.rope.push = 0;
        if (this.held) {
            this._pushed = null;
            return;
        }
        const height = this.rope.heightAtPost, isTouching = this.rope.barForces[PrusikBar.TOP] > 0;
        this._pushed ??= {from: height, moved: false, arrived: false, blocked: false, top: height, still: 0};
        const pushed = this._pushed;
        if (pushed.arrived) return;
        pushed.moved ||= height > pushed.from + MOVED;
        // La carga se quita de a poco, y recién después se empuja
        if (this._pulls.some((pull) => pull > 0)) return;
        this.rope.push = HAND;
        if (height > pushed.top + BLOCKED_RISE || !isTouching) {
            pushed.top = height;
            pushed.still = 0;
        } else pushed.still += time;
        pushed.blocked = pushed.still > BLOCKED_TIME;
        // Tocando la traba no alcanza con el tramo: sigue empujando hasta ver si pasa
        pushed.arrived = pushed.blocked || (!isTouching && height > pushed.from + PUSH_STRIDE);
    }

    /**
     * Sin carga, corre el tensor un tramo sobre la cuerda firme: una vez hacia el poste, y la siguiente para el otro
     * lado, salvo que ya esté cerca de donde iba. Así se lo puede correr muchas veces.
     * @param {number} time — el que va a pasar
     */
    _slide(time) {
        this.rope.push = 0;
        if (this.held) {
            this._pushed = null;
            return;
        }
        const place = this.rope.hitchPlace;
        if (!this._pushed) {
            this._way = place > HITCH_NEAR ? -1 : place < HITCH_FAR ? 1 : -this._way;
            this._pushed = {from: place, way: this._way, moved: false, arrived: false, time: 0};
        }
        const pushed = this._pushed, far = pushed.way * (place - pushed.from);
        if (pushed.arrived) return;
        pushed.moved ||= far > MOVED;
        if (this._pulls.some((pull) => pull > 0)) return;
        this.rope.push = pushed.way * HAND;
        pushed.time += time;
        // Al alejarlo del poste arrastra a toda la cuerda, y puede no llegar
        pushed.arrived = far > SLIDE_STRIDE || (pushed.moved && pushed.time > SLIDE_TIME);
    }

    /** Si el tensor se está ajustando: la mano tira de la cola hasta que está toda la carga. */
    get _isSnugging() {
        return Boolean(this._hitch) && this.held && this._pulls.some((pull, k) => this._tails[k] && pull > 0);
    }

    /** Lleva la fuerza de cada punta hacia la que corresponde. */
    _pull() {
        this._pulls.forEach((pull, k) => {
            if (k === this._anchor) return;
            const target = this._targetPull(k), way = this._loads[k] ?? this._tails[k];
            const next = pull + Math.max(-PULL_RATE, Math.min(PULL_RATE, target - pull));
            this._pulls[k] = next;
            this.rope.pulls[k] = next > 0 ? way.map((v) => v * next) : null;
        });
        if (this._anchor === undefined) return;
        const others = this.rope.pulls.filter((pull, k) => pull && k !== this._anchor);
        this.rope.pulls[this._anchor] = [0, 1, 2].map((c) => -others.reduce((sum, pull) => sum + pull[c], 0));
    }

    /** @param {number} end */
    _targetPull(end) {
        if (this._loads[end]) return (this.isStopper || this.isGrip) && !this.held ? 0 : this.load;
        if (this._hitch && this._pulls.every((pull, k) => !this._loads[k] || pull >= this.load)) return 0;
        if (!this.held) return 0;
        return this._hitch ? Math.min(SNUG, this.load) : this.hand;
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
