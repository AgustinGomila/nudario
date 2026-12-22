/**
 * KnotSurface — La superficie de Seifert al día mientras el nudo se mueve. Sin DOM ni WebGL.
 *
 * Se calcula en los ejes propios del nudo: girarlo no la cambia. Cada cálculo se reparte entre varios cuadros;
 * mientras tanto queda la anterior, con el borde siempre sobre la cuerda.
 */

import {pinToRope, seifertSurface} from '../core/topology/seifert-surface.js';

/** Movimiento, en lados, que no justifica rehacerla. */
const TOLERANCE = 2e-3;

export class KnotSurface {
    constructor() {
        this.forget();
    }

    forget() {
        /** @type {import('../core/topology/seifert-surface.js').SeifertSurface|null} en los ejes del nudo */
        this.surface = null;
        this._knot = null;
        this._work = null;
        this._source = null;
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
        if (!this._work && (!this._source || moved(own.positions, this._source))) {
            this._source = own.positions;
            this._work = seifertSurface(own);
        }
        while (this._work) {
            const {done, value} = this._work.next();
            if (done) {
                this.surface = value;
                this._work = null;
            } else if (this.surface && now() >= deadline) break;
        }
        pinToRope(this.surface, own);
    }
}

function toFrame(p, f) {
    const own = new Float64Array(p.length);
    for (let i = 0; i < p.length; i += 3) {
        for (let c = 0; c < 3; c++) own[i + c] = p[i] * f[3 * c] + p[i + 1] * f[3 * c + 1] + p[i + 2] * f[3 * c + 2];
    }
    return own;
}

function moved(a, b) {
    return a.some((v, i) => Math.abs(v - b[i]) > TOLERANCE);
}
