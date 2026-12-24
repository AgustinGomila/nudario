/**
 * KnotSurface — La superficie de Seifert al día mientras el nudo se mueve. Sin DOM ni WebGL.
 *
 * Se calcula en los ejes propios del nudo: girarlo no la cambia. Armar la malla se reparte entre varios cuadros;
 * mientras tanto la anterior acompaña a la cuerda. La nueva entra ya acompañada, y el cambio no se nota.
 */

import {toFrame} from '../core/geometry/rotation.js';
import {follow, Grid, largestMove, seifertSurface} from '../core/topology/seifert-surface.js';

/** Movimiento, en lados, que no justifica rehacerla. */
const TOLERANCE = 2e-3;

/**
 * Movimiento de la cuerda, en lados y desde el cuadro anterior, que ya no se puede acompañar: la superficie cambia de
 * forma de golpe y la malla se rompería en picos. Pasa al tirar con fuerza. Ahí se arma otra en el momento, solo con la
 * grilla gruesa, que tarda casi lo mismo.
 */
const TOO_FAR = 0.7;

/** Mallas con la grilla fina antes de volver a probar la gruesa. */
const RETRY_EVERY = 12;

export class KnotSurface {
    constructor() {
        /** Cuántas veces cambió la malla, que acompaña a la cuerda en el lugar. */
        this.changes = 0;
        this.forget();
    }

    forget() {
        /** @type {import('../core/topology/seifert-surface.js').SeifertSurface|null} en los ejes del nudo */
        this.surface = null;
        /** Forma de la última malla sin defectos: las que se arman al tirar con fuerza pueden tenerlos. */
        this.shape = null;
        this._knot = null;
        this._work = null;
        /** Dónde estaba la cuerda al empezar la malla en curso, y en el último cuadro. */
        this._source = null;
        this._last = null;
        this._turn = 0;
        this._meshes = 0;
        /** La malla se armó de apuro, solo con la grilla gruesa. */
        this._rough = false;
    }

    /**
     * @param {import('../core/knots/knot.js').Knot} knot
     * @param {Float64Array} frame — los ejes del nudo
     * @param {number} deadline — cuándo dejar de calcular. La primera de cada nudo se termina igual
     * @param {() => number} [now]
     */
    update(knot, frame, deadline, now = () => performance.now()) {
        if (knot !== this._knot) {
            this.forget();
            this._knot = knot;
        }
        const own = {...knot, positions: toFrame(knot.positions, frame)};
        let before = this._last, fresh = false;
        const tooFar = before !== null && largestMove(own.positions, before) > TOO_FAR;
        // La que estaba en curso es de una cuerda que ya quedó lejos
        if (tooFar) this._work = null;
        if (!this._work && (tooFar || this._rough || !this._source || moved(own.positions, this._source))) {
            this._source = own.positions;
            // Si hizo falta la grilla fina, se sigue con ella; cada tanto se vuelve a probar la otra
            this._meshes++;
            const grid = this.surface?.fine && this._meshes % RETRY_EVERY !== 0 ? Grid.FINE : Grid.AUTO;
            this._work = seifertSurface(own, tooFar ? Grid.COARSE : grid);
            this._rough = tooFar;
        }
        while (this._work) {
            const {done, value} = this._work.next();
            if (done) {
                this.surface = value;
                this.changes++;
                if (value.shape.borders === knot.components.length) this.shape = value.shape;
                before = this._source;
                fresh = true;
                this._work = null;
            } else if (this.surface && !tooFar && now() >= deadline) break;
        }
        if (before !== own.positions && moved(own.positions, before)) {
            // Entre dos mallas alcanza con ajustar media por cuadro; la nueva entra ajustada entera
            this._turn = 1 - this._turn;
            follow(this.surface, own, before, fresh ? null : this._turn);
            this.changes++;
            before = own.positions;
        }
        this._last = before;
    }
}

/**
 * Si algún vértice se movió más que TOLERANCE.
 * @param {Float64Array} a — xyz por vértice
 * @param {Float64Array} b — ídem, en el otro momento
 */
function moved(a, b) {
    return a.some((v, i) => Math.abs(v - b[i]) > TOLERANCE);
}
