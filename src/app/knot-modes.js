/**
 * knot-modes.js — Lo que puede estar haciendo el nudo: relajarse, girar en 4D, desatarse en 4D, cambiar un cruce o
 * abrirlo. Sin DOM ni WebGL.
 *
 * Todos tienen la misma forma (ver KnotMode), y KnotSession usa uno por vez. Relaxation es el de siempre: los demás
 * parten de su nudo y trabajan sobre una copia. Al salir de 4D vuelve como estaba.
 */

import {Relaxer} from '../core/dynamics/relaxer.js';
import {Stage, Untangler} from '../core/dynamics/untangler.js';
import {FourTurn} from '../core/geometry/four-turn.js';
import {fromFrame, toFrame} from '../core/geometry/rotation.js';
import {Knot} from '../core/knots/knot.js';
import {approach, Pacer} from '../core/pace.js';

/** Movimiento por paso (en lados) por debajo del cual el nudo se da por acomodado. */
const SETTLED_MOVEMENT = 2e-4;

/** Al volver al centro: la parte del camino que hace por cuadro, y a cuánto, en lados, se da por llegado. */
const GLIDE = 0.08, ARRIVED = 0.01;

/** En 4D hay tramos que se estiran: cada lado se parte en tantos. */
const FOUR_DETAIL = 2;

/** Desatar da un paso de cada tantos de la relajación: es rápido, y hay que alcanzar a verlo. */
const UNTANGLE_SLOWNESS = 3;

/** Cuadros que tarda una hebra en atravesar a otra: tiene que alcanzar a verse. */
const CHANGE_FRAMES = 45;

/**
 * HELD: frenado en un movimiento de Reidemeister, lo decide la app. SEARCHING: ídem, mientras los números de las
 * paredes buscan otro equilibrio. FOUR: girando en cuatro dimensiones.
 * UNTANGLING y UNTANGLED: desatándose en ellas, y ya desatado. CHANGING: una hebra está atravesando a otra, o
 * acercándose para unirse con ella.
 * LOOSENING: relajándose con otras fuerzas, para que se separen cuerdas sueltas (lo decide KnotSession).
 * @enum {string}
 */
export const Phase = Object.freeze({
    RELAXING: 'relaxing', SETTLED: 'settled', PAUSED: 'paused', HELD: 'held', SEARCHING: 'searching',
    FOUR: 'four',
    UNTANGLING: 'untangling', UNTANGLED: 'untangled', CHANGING: 'changing', LOOSENING: 'loosening',
});

/**
 * @typedef {Object} KnotMode
 * @property {import('../core/knots/knot.js').Knot} knot — el que se ve
 * @property {(running: boolean) => string} phase — Phase; `running`: no está en pausa
 * @property {(running: boolean) => boolean} active — hay algo que simular
 * @property {(axis: number[], angle: number) => void} rotate — gira lo que se ve
 * @property {(budget: Budget, running: boolean, rope: Rope) => void} advance
 */

/**
 * Hasta cuándo simular en un cuadro.
 * @typedef {Object} Budget
 * @property {number} maxSteps
 * @property {number} frames — cuántos cuadros de 1/60 s vale: ver pace.js
 * @property {number} deadline — cuándo dejar de simular, según `now`
 * @property {() => number} now
 */

/**
 * Cómo se comporta la cuerda al relajarse.
 * @typedef {Object} Rope
 * @property {string} repulsion — Repulsion
 * @property {number} repulsionStrength — cuántas veces la de siempre
 * @property {number} diameter — en lados
 * @property {number} inertia — ver Relaxer
 * @property {number} shake — ídem; agitada, nunca se da por acomodada
 * @property {number} gravity — ídem; solo si hay piso
 * @property {number} waveAmplitude — ver WaveShape; con ondas tampoco se da por acomodada
 * @property {number} waveLength — ídem
 * @property {number} wavePeriod — ídem
 * @property {number} wavePulses — ídem
 * @property {boolean} waveSingle — ídem, `isSingle`
 */

/**
 * Lo que quiere quien toca la cuerda.
 * @typedef {Object} Hand
 * @property {import('../core/dynamics/relaxer.js').Pull|null} pull — de dónde tira, y hacia dónde
 * @property {Iterable<number>} pins — vértices fijos
 */

/** El nudo en reposo, su relajación y los tirones. */
export class Relaxation {
    /**
     * @param {import('../core/knots/knot.js').Knot} knot — se modifica en el lugar
     * @param {Iterable<number>} [pins] — vértices fijos
     */
    constructor(knot, pins = []) {
        this.knot = knot;
        this.steps = 0;
        this._relaxer = new Relaxer(knot);
        this._relaxer.pinned = new Set(pins);
        /** Lo último que se pidió. Con otro hilo, puede no haberse aplicado: lo que rige lo tiene el Relaxer. */
        this._pull = null;
        this._pins = new Set(pins);
        /** Cuántas veces se la tocó. */
        this.touches = 0;
        /** En qué paso se aplicó lo último que se pidió. */
        this.touchedAt = 0;
        /** Avanza en otro hilo: ver follow(). */
        this._isFollowing = false;
        /** Se pidió algo que todavía no rige. */
        this._isPending = false;
        this._settled = false;
        /** Quedó lejos del centro y está volviendo de a poco. */
        this._gliding = false;
        /** Cambia con todo lo que se le hace, menos la mano: ver RemoteRelaxation. */
        this.revision = 0;
    }

    /**
     * Sigue desde un estado guardado.
     * @param {ReturnType<Relaxation['save']>} saved — también si pasó por un archivo
     */
    static restore({positions, components, pins, pull, floor, bounds, steps, settled, gliding, relaxer}) {
        const relaxation = new Relaxation(new Knot(Float64Array.from(positions), components), pins);
        relaxation._pull = relaxation._relaxer.pull = pull;
        relaxation._relaxer.floor = floor;
        // En JSON, Infinity queda en null
        relaxation._relaxer.bounds = bounds ?? Infinity;
        relaxation._relaxer.restore(relaxer);
        relaxation.steps = steps;
        relaxation._settled = settled;
        relaxation._gliding = gliding;
        return relaxation;
    }

    /** Todo lo que hace falta para seguir igual desde acá, y poder escribirlo en un archivo. */
    save() {
        const {knot: {positions, components}, _relaxer: relaxer} = this;
        return {
            positions: [...positions], components, pins: [...relaxer.pinned], pull: relaxer.pull, floor: this.floor,
            bounds: relaxer.bounds, steps: this.steps, settled: this._settled, gliding: this._gliding,
            relaxer: relaxer.save(),
        };
    }

    /** Lo que cambia al avanzar, sin lo que se elige: alcanza para que otra igual siga desde acá. Ver follow(). */
    progress() {
        const {knot: {positions}, _relaxer: relaxer} = this, {lastMovement, clearance, growing} = relaxer;
        return {
            positions: positions.slice(), steps: this.steps, settled: this._settled, gliding: this._gliding,
            touchedAt: this.touchedAt, last: {lastMovement, clearance, growing}, relaxer: relaxer.save(),
        };
    }

    /**
     * Queda como otra que avanzó desde el mismo lugar, con las mismas opciones. Desde acá, lo que haga la mano no rige
     * hasta que la otra lo aplique, o hasta land().
     * @param {ReturnType<Relaxation['progress']>} progress
     * @param {Hand} hand — la que aplicó la otra
     * @param {boolean} isLast — es lo último que se pidió
     */
    follow({positions, steps, settled, gliding, touchedAt, last, relaxer}, {pull, pins}, isLast) {
        this._isFollowing = true;
        this._isPending = !isLast;
        this._relaxer.pull = pull;
        this._relaxer.pinned = new Set(pins);
        this.touchedAt = touchedAt;
        this.knot.positions.set(positions);
        this.steps = steps;
        this._settled = settled;
        this._gliding = gliding;
        this._relaxer.restore(relaxer);
        Object.assign(this._relaxer, last);
    }

    /** Vuelve a avanzar sola, desde donde quedó. */
    land() {
        this._isFollowing = false;
        if (this._isPending) this._apply();
    }

    /** Lo que quiere la mano, para mandarlo a otro hilo. @returns {Hand} */
    get hand() {
        return {pull: this._pull, pins: [...this._pins]};
    }

    /** Lo que rige: con otro hilo, puede ir un poco atrás. @returns {Hand} */
    get applied() {
        const {pull, pinned} = this._relaxer;
        return {pull, pins: [...pinned]};
    }

    /** Hace lo que quiere la mano. @param {Hand} hand */
    touch({pull, pins}) {
        this._pull = pull;
        this._pins = new Set(pins);
        this.touches++;
        if (this._isFollowing) this._isPending = true;
        else this._apply();
    }

    /** Desde ahora rige lo último que se pidió. */
    _apply() {
        const {_relaxer: relaxer, _pull: pull, _pins: pins} = this;
        const isReleased = relaxer.pull !== null && pull === null;
        const isFreed = [...relaxer.pinned].some((pin) => !pins.has(pin));
        relaxer.pull = pull;
        relaxer.pinned = new Set(pins);
        // También en pausa: los giros son alrededor del origen
        if (isReleased || isFreed) this._gliding = pins.size === 0;
        if (isReleased) this._center();
        this._isPending = false;
        this.touchedAt = this.steps;
        this._rouse();
    }

    get grabbedVertex() {
        return this._pull?.vertex ?? null;
    }

    /** Ver Relaxer.effort. */
    get effort() {
        return this._relaxer.effort;
    }

    /** @param {boolean} running */
    phase(running) {
        if (!running) return Phase.PAUSED;
        return this._settled ? Phase.SETTLED : Phase.RELAXING;
    }

    /** @param {boolean} running */
    active(running) {
        return this._gliding || this._isPending || this._pull !== null || this._simulates(running);
    }

    /** Hay pasos que dar. @param {boolean} running */
    _simulates(running) {
        return this._relaxer.pull !== null || (running && !this._settled);
    }

    /** Está volviendo al centro. */
    get gliding() {
        return this._gliding;
    }

    /**
     * @param {number} vertex
     * @param {number[]} target — xyz
     */
    grab(vertex, target) {
        const {_pull: pull} = this;
        // Con la mano quieta no hay nada nuevo, y despertarla la frenaría
        if (pull?.vertex === vertex && pull.target.every((v, c) => v === target[c])) return;
        this.touch({pull: {vertex, target}, pins: this._pins});
    }

    release() {
        if (this._pull) this.touch({pull: null, pins: this._pins});
        else {
            // Sin nada en la mano igual la recentra: así empieza cada nudo
            this._gliding = this.pins.size === 0;
            this._center();
            this.wake();
        }
    }

    /** Vértices fijos. @returns {ReadonlySet<number>} */
    get pins() {
        return this._pins;
    }

    /** @param {number} vertex */
    pin(vertex) {
        this.touch({pull: this._pull, pins: [...this._pins, vertex]});
    }

    /** @param {number} vertex */
    unpin(vertex) {
        this.touch({pull: this._pull, pins: [...this._pins].filter((pin) => pin !== vertex)});
    }

    /**
     * Con algún punto fijo no se recentra: lo correría de lugar. Con piso, solo de costado.
     * @param {number} [frames] — ver Budget
     */
    _center(frames = 1) {
        if (this.pins.size > 0) {
            this._gliding = false;
            return;
        }
        const [x, y, z] = this.knot.middle, offset = [-x, this.floor === null ? -y : 0, -z];
        if (Math.hypot(...offset) < ARRIVED) this._gliding = false;
        const part = this._gliding ? approach(GLIDE, frames) : 1;
        this.knot.move(offset.map((v) => part * v));
    }

    /** Termina de volver al centro, de una vez. */
    arrive() {
        this.revision++;
        this._gliding = false;
        this._center();
    }

    /** Distancia del centro a las paredes. @param {number} distance */
    set bounds(distance) {
        if (distance !== this._relaxer.bounds) this.revision++;
        // Si se acercan, puede haber quedado algo afuera
        if (distance < this._relaxer.bounds) this._settled = false;
        this._relaxer.bounds = distance;
    }

    /** Altura del piso; null: no hay, ni tampoco gravedad. */
    get floor() {
        return this._relaxer.floor;
    }

    /** @param {number|null} height — si ya había, el nudo sube o baja con él, salvo que tenga puntos fijos */
    set floor(height) {
        const before = this.floor;
        if (height === before) return;
        this.revision++;
        this._relaxer.floor = height;
        if (height !== null && before !== null && this.pins.size === 0) this.knot.move([0, height - before, 0]);
        else {
            if (height === null) this._gliding = this.pins.size === 0;
            this._lift();
            this.wake();
        }
    }

    /** Si algo quedó debajo del piso, sube el nudo entero. Con puntos fijos no: baja el piso (ver ProjectionRoom). */
    _lift() {
        if (this.floor === null || this.pins.size > 0) return;
        const p = this.knot.positions;
        let lowest = Infinity;
        for (let a = 1; a < p.length; a += 3) lowest = Math.min(lowest, p[a]);
        if (lowest < this.floor) this.knot.move([0, this.floor - lowest, 0]);
    }

    /** Algo cambió: aunque estuviera acomodado, hay que volver a relajarlo. */
    wake() {
        this.revision++;
        this._rouse();
    }

    _rouse() {
        this._settled = false;
        this._relaxer.rest();
    }

    /**
     * Rígido: si estaba acomodado, sigue acomodado. Con piso no: gira donde está, y vuelve a caer.
     * @param {number[]} axis — unitario
     * @param {number} angle — radianes
     */
    rotate(axis, angle) {
        this.revision++;
        if (this.floor === null && !this._gliding) {
            this._relaxer.rotate(axis, angle);
            // Una punta larga pudo haber pasado de una pared
            if (this.knot.radius() > this._relaxer.bounds) this._settled = false;
            return;
        }
        const {middle} = this.knot;
        this.knot.move(middle.map((v) => -v));
        this._relaxer.rotate(axis, angle);
        this.knot.move(middle);
        this._lift();
        if (this.floor !== null) this._settled = false;
    }

    /**
     * @param {Budget} budget
     * @param {boolean} running — en pausa solo se mueve por los tirones
     * @param {Rope} rope
     */
    advance({maxSteps, deadline, now, frames}, running, rope) {
        const {repulsion, repulsionStrength, diameter, inertia, shake, gravity} = rope, relaxer = this._relaxer;
        relaxer.diameter = diameter;
        relaxer.repulsion = running ? repulsion : null;
        relaxer.repulsionStrength = repulsionStrength;
        relaxer.inertia = inertia;
        relaxer.shake = running ? shake : 0;
        const moved = shake > 0 || rope.waveAmplitude > 0;
        relaxer.wave = !running || rope.waveAmplitude === 0 ? null : {
            amplitude: rope.waveAmplitude, length: rope.waveLength, period: rope.wavePeriod, pulses: rope.wavePulses,
            isSingle: rope.waveSingle,
        };
        relaxer.gravity = running && this.floor !== null ? gravity : 0;
        for (let k = 0; k < maxSteps && this._simulates(running); k++) {
            relaxer.step();
            this.steps++;
            const still = relaxer.lastMovement < SETTLED_MOVEMENT && !relaxer.growing;
            if (relaxer.pull === null && !moved && still) this._settled = true;
            if (now() >= deadline) break;
        }
        // Mientras se arrastra, recentrar movería la cuerda bajo el puntero
        if (relaxer.pull === null) this._center(frames);
    }
}

/** El nudo quieto, girando en cuatro dimensiones: se ve su proyección, con más vértices. */
export class FourTurning {
    /**
     * @param {import('../core/knots/knot.js').Knot} resting — no se modifica
     * @param {Float64Array} frame — los ejes del nudo: el giro es en ellos
     */
    constructor(resting, frame) {
        this.knot = resting.refined(FOUR_DETAIL);
        this.turn = new FourTurn(toFrame(this.knot.positions, frame), this.knot.next);
        this._frame = frame;
        this._angle = 0;
        this._show();
    }

    /** Radianes, de 0 a 2π. */
    get angle() {
        return this._angle;
    }

    /** @param {number} angle */
    set angle(angle) {
        this._angle = angle;
        this.turn.turn(angle);
        this._show();
    }

    phase() {
        return Phase.FOUR;
    }

    active() {
        return false;
    }

    /** Los ejes del nudo ya giraron: alcanza con volver a proyectarlo en ellos. */
    rotate() {
        this._show();
    }

    advance() {
    }

    _show() {
        fromFrame(this.turn.positions, this._frame, this.knot.positions);
    }
}

/** Una copia del nudo, desatándose en cuatro dimensiones. */
export class Untangling {
    /** @param {import('../core/knots/knot.js').Knot} resting — no se modifica */
    constructor(resting) {
        this.knot = resting.clone();
        this.untangler = new Untangler(this.knot);
        this._pacer = new Pacer();
    }

    /** @param {boolean} running */
    phase(running) {
        if (this.untangler.stage === Stage.DONE) return Phase.UNTANGLED;
        return running ? Phase.UNTANGLING : Phase.PAUSED;
    }

    /** @param {boolean} running */
    active(running) {
        return running && this.untangler.stage !== Stage.DONE;
    }

    /**
     * @param {number[]} axis — unitario
     * @param {number} angle — radianes
     */
    rotate(axis, angle) {
        this.untangler.rotate(axis, angle);
    }

    /**
     * @param {Budget} budget
     * @param {boolean} running
     */
    advance({maxSteps, deadline, now}, running) {
        for (let left = this._pacer.due(maxSteps / UNTANGLE_SLOWNESS); left > 0 && this.active(running); left--) {
            this.untangler.step();
            if (now() >= deadline) break;
        }
    }
}

/** Una copia del nudo, con una hebra que va hacia otra. Al terminar es otro nudo, o el mismo con otra forma. */
export class CrossingChange {
    /**
     * @param {import('../core/knots/knot.js').Knot} resting — no se modifica
     * @param {import('../core/knots/knot.js').Knot} changed — cómo queda, con los mismos vértices; si se
     *   unen hebras, justo antes de unirse
     */
    constructor(resting, changed) {
        this.knot = resting.clone();
        this.changed = changed;
        this._from = resting.clone();
        this._frame = 0;
    }

    get done() {
        return this._frame >= CHANGE_FRAMES;
    }

    phase() {
        return Phase.CHANGING;
    }

    /** También en pausa: lo pidió quien la usa. */
    active() {
        return !this.done;
    }

    /**
     * @param {number[]} axis — unitario
     * @param {number} angle — radianes
     */
    rotate(axis, angle) {
        for (const knot of [this.knot, this._from, this.changed]) knot.rotate(axis, angle);
    }

    /** Sigue, sin importar la velocidad de la relajación. @param {Budget} budget */
    advance({frames}) {
        this._frame += frames;
        const u = Math.min(1, this._frame / CHANGE_FRAMES), t = u * u * (3 - 2 * u);
        const {positions: from} = this._from, {positions: to} = this.changed;
        for (let k = 0; k < from.length; k++) this.knot.positions[k] = from[k] + t * (to[k] - from[k]);
    }
}
