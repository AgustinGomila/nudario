/**
 * KnotSurface — La superficie de Seifert al día mientras el nudo se mueve. Sin DOM ni WebGL.
 *
 * Se calcula en los ejes propios del nudo: girarlo no la cambia. Armar la malla se reparte entre varios cuadros;
 * mientras tanto la anterior acompaña a la cuerda. La nueva entra ya acompañada, y el cambio no se nota.
 */

import {toFrame} from '../core/geometry/rotation.js';
import {follow, seifertSurface} from '../core/topology/seifert-surface.js';

/** Movimiento, en lados, que no justifica rehacerla. */
const TOLERANCE = 2e-3;

/** Mallas con la grilla fina antes de volver a probar la gruesa. */
const RETRY_EVERY = 12;

export class KnotSurface {
    constructor() {
        this.forget();
    }

    forget() {
        /** @type {import('../core/topology/seifert-surface.js').SeifertSurface|null} en los ejes del nudo */
        this.surface = null;
        this._knot = null;
        this._work = null;
        /** Dónde estaba la cuerda al empezar la malla en curso, y en el último cuadro. */
        this._source = null;
        this._last = null;
        this._turn = 0;
        this._meshes = 0;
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
        if (!this._work && (!this._source || moved(own.positions, this._source))) {
            this._source = own.positions;
            // Si hizo falta la grilla fina, se sigue con ella; cada tanto se vuelve a probar la otra
            this._meshes++;
            this._work = seifertSurface(own, this.surface?.fine && this._meshes % RETRY_EVERY !== 0);
        }
        while (this._work) {
            const {done, value} = this._work.next();
            if (done) {
                this.surface = value;
                before = this._source;
                fresh = true;
                this._work = null;
            } else if (this.surface && now() >= deadline) break;
        }
        if (before !== own.positions && moved(own.positions, before)) {
            // Entre dos mallas alcanza con ajustar media por cuadro; la nueva entra ajustada entera
            this._turn = 1 - this._turn;
            follow(this.surface, own, before, fresh ? null : this._turn);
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
