/**
 * KnotSession — El nudo en pantalla y su relajación: estado y reglas, sin DOM ni WebGL.
 *
 * Decide cuándo simular (relajando o arrastrando), cuándo el nudo ya se acomodó y si sigue
 * siendo el mismo.
 */

import {buildKnot, catalogEntry} from '../core/knots/catalog.js';
import {Relaxer, Repulsion} from '../core/dynamics/relaxer.js';
import {alexanderPolynomial, knotDeterminant} from '../core/topology/alexander.js';
import {threeColorings} from '../core/topology/coloring.js';
import {linkingNumbers, simplestView} from '../core/topology/crossings.js';
import {genusBound} from '../core/topology/seifert-surface.js';
import {FourTurn} from '../core/geometry/four-turn.js';
import {fromFrame, rotateVectors, toFrame} from '../core/geometry/rotation.js';

/** Movimiento por paso (en lados) por debajo del cual el nudo se da por acomodado. */
const SETTLED_MOVEMENT = 2e-4;

/** En 4D hay tramos que se estiran: cada lado se parte en tantos. */
const FOUR_DETAIL = 2;

/** @enum {string} — HELD: frenado en un movimiento de Reidemeister, lo decide la app; FOUR: girando en cuatro dimensiones */
export const Phase = Object.freeze({
    RELAXING: 'relaxing', SETTLED: 'settled', PAUSED: 'paused', HELD: 'held', FOUR: 'four',
});

export class KnotSession {
    constructor() {
        this.entry = null;
        /** El nudo a la vista, y el que se relaja: son distintos solo en 4D. */
        this.knot = null;
        this.restingKnot = null;
        /** @type {FourTurn|null} en los ejes del nudo */
        this.four = null;
        this._fourAngle = 0;
        this.steps = 0;
        /** Ejes propios del nudo, uno detrás de otro: giran con él. */
        this.frame = identity();
        this._relaxing = true;
        this._settled = false;
        this._repulsion = Repulsion.NEAR;
        this._relaxer = null;
        this._reference = [];
    }

    get phase() {
        if (this.four) return Phase.FOUR;
        if (!this._relaxing) return Phase.PAUSED;
        return this._settled ? Phase.SETTLED : Phase.RELAXING;
    }

    get relaxing() {
        return this._relaxing;
    }

    /** @param {boolean} value */
    set relaxing(value) {
        this._relaxing = value;
        this._wake();
    }

    get repulsion() {
        return this._repulsion;
    }

    /** @param {string} value — Repulsion */
    set repulsion(value) {
        this._repulsion = value;
        this._wake();
    }

    get grabbedVertex() {
        return this._relaxer.pull?.vertex ?? null;
    }

    // ─── Arrastre ─────────────────────────────────────────────────────────

    /** Hay algo que simular. */
    get active() {
        return !this.four && (this._relaxer.pull !== null || (this._relaxing && !this._settled));
    }

    /**
     * Carga un nudo del catálogo desde su forma inicial.
     * @param {string} id
     */
    load(id) {
        this.entry = catalogEntry(id);
        this.knot = this.restingKnot = buildKnot(this.entry);
        this.four = null;
        this._relaxer = new Relaxer(this.knot);
        this._reference = alexanderPolynomial(this.knot);
        this.frame = identity();
        this.steps = 0;
        this._settled = false;
    }

    /**
     * Empieza a tirar de un vértice, o cambia hacia dónde.
     * @param {number} vertex
     * @param {number[]} target — xyz
     */
    grab(vertex, target) {
        if (this.four) return;
        this._relaxer.pull = {vertex, target};
        this._wake();
    }

    release() {
        this._relaxer.pull = null;
        // También en pausa: los giros son alrededor del origen
        this.restingKnot.center();
        this._wake();
    }

    // ─── Simulación ───────────────────────────────────────────────────────

    /**
     * Gira el nudo alrededor de su centro. Es rígido: si estaba acomodado, sigue acomodado.
     * @param {number[]} axis — unitario, en los ejes de la escena
     * @param {number} angle — radianes
     */
    rotate(axis, angle) {
        this._relaxer.rotate(axis, angle);
        rotateVectors(this.frame, axis, angle);
        if (this.four) this._showFour();
    }

    // ─── Cuatro dimensiones ───────────────────────────────────────────────

    /**
     * Entra en 4D con el nudo quieto como está, o vuelve a él.
     * @param {boolean} on
     */
    setFour(on) {
        if (on === (this.four !== null)) return;
        if (!on) {
            this.four = null;
            this.knot = this.restingKnot;
            return;
        }
        this.release();
        this.knot = this.restingKnot.refined(FOUR_DETAIL);
        this.four = new FourTurn(toFrame(this.knot.positions, this.frame), this.knot.next);
        this.fourAngle = 0;
    }

    /** Radianes, de 0 a 2π. */
    get fourAngle() {
        return this._fourAngle;
    }

    /** @param {number} angle */
    set fourAngle(angle) {
        this._fourAngle = angle;
        if (!this.four) return;
        this.four.turn(angle);
        this._showFour();
    }

    _showFour() {
        fromFrame(this.four.positions, this.frame, this.knot.positions);
    }

    /**
     * Avanza hasta `maxSteps` pasos o hasta que `now()` pase `deadline`.
     * @param {number} maxSteps
     * @param {number} deadline
     * @param {() => number} [now]
     */
    advance(maxSteps, deadline, now = () => performance.now()) {
        if (!this.active) return;
        const relaxer = this._relaxer;
        relaxer.repulsion = this._relaxing ? this._repulsion : null;
        for (let k = 0; k < maxSteps && this.active; k++) {
            relaxer.step();
            this.steps++;
            if (relaxer.pull === null && relaxer.lastMovement < SETTLED_MOVEMENT) this._settled = true;
            if (now() >= deadline) break;
        }
        // Mientras se arrastra, recentrar movería la cuerda bajo el puntero
        if (relaxer.pull === null) this.knot.center();
    }

    // ─── Medidas ──────────────────────────────────────────────────────────

    /** Lo mínimo que puede valer el género de una superficie que lo tenga de borde; null si no se sabe. */
    get genusBound() {
        return genusBound(this._reference, this.knot.components.length);
    }

    /**
     * Datos del nudo. En 4D, los del que gira, no los de su sombra.
     * @returns {import('../ui/control-panel.js').Measures}
     */
    measure() {
        const polynomial = alexanderPolynomial(this.restingKnot), {crossings} = simplestView(this.restingKnot);
        return {
            polynomial,
            determinant: knotDeterminant(polynomial),
            colorings: threeColorings(this.restingKnot, crossings).length,
            linking: linkingNumbers(crossings, this.restingKnot.components.length),
            intact: polynomial.join() === this._reference.join(),
            components: this.restingKnot.components.length,
            length: this.restingKnot.length(),
        };
    }

    _wake() {
        this._settled = false;
        this._relaxer?.rest();
    }
}

const identity = () => Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1);
