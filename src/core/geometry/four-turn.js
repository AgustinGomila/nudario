/**
 * four-turn.js — Un nudo que gira en cuatro dimensiones, visto en tres.
 *
 * El nudo se apoya sobre una esfera de cuatro dimensiones, que gira en dos planos a la vez: una vuelta en xw
 * mientras da dos en yw. Se la mira en perspectiva desde afuera, sobre el eje w.
 *
 * En cuatro dimensiones el giro es rígido y las hebras nunca se tocan. Su proyección sí se deforma, y en ella
 * dos hebras pueden atravesarse: están en el mismo lugar visto desde acá, a distinta altura en w.
 * La perspectiva también correría al nudo entero: se lo traslada para que su centro quede quieto.
 */

import {ropeCenter} from './curves.js';

/** Distancia del ojo al centro de la esfera, en radios de la esfera. Más cerca deforma más; a 1 la tocaría. */
const EYE = 1.8;
/** Vueltas en xw y en yw por cada vuelta completa. Enteras, para que se cierre. */
const TURNS = Object.freeze([1, 2]);
/** Hasta dónde llega la proyección de la esfera, en radios de ella. */
const RIM = EYE / Math.sqrt(EYE * EYE - 1);
/** Qué parte de esa proyección ocupa el nudo en reposo: el resto es lugar para su superficie. */
const FILL = 0.85;
/** La superficie que se pase de la proyección se apoya casi en su borde. */
const EDGE = 0.999;
/** En cuántos ángulos se mide el tamaño de la vuelta. */
const RADIUS_ANGLES = 90;

export class FourTurn {
    /**
     * @param {Float64Array} positions — xyz del nudo en reposo
     * @param {Int32Array} next — el siguiente de cada vértice
     */
    constructor(positions, next) {
        const {center, reach} = box(positions);
        this._center = center;
        this._unit = reach / (FILL * RIM);
        this._next = next;
        this._lifted = this.lift(positions);
        this._home = ropeCenter(positions, next);
        this._angle = 0;
        this._shift = [0, 0, 0];
        /** El nudo girado, xyz. */
        this.positions = new Float64Array(positions.length);
        /** Hasta dónde llega la cuerda en toda la vuelta, medido desde el origen. */
        this.radius = 0;
        for (let k = 0; k < RADIUS_ANGLES; k++) {
            this.turn(2 * Math.PI * k / RADIUS_ANGLES);
            const p = this.positions;
            for (let i = 0; i < p.length; i += 3) {
                this.radius = Math.max(this.radius, Math.hypot(p[i], p[i + 1], p[i + 2]));
            }
        }
        this.turn(0);
    }

    /**
     * Gira el nudo sin mover su centro geométrico.
     * @param {number} angle — radianes; con 0 y con 2π queda como en reposo
     */
    turn(angle) {
        this._angle = angle;
        this._shift = [0, 0, 0];
        this.project(this._lifted, this.positions);
        const now = ropeCenter(this.positions, this._next);
        this._shift = this._home.map((v, c) => v - now[c]);
        for (let i = 0; i < this.positions.length; i++) this.positions[i] += this._shift[i % 3];
    }

    /**
     * Los puntos de la esfera que, en reposo, se ven justo en estos lugares.
     * @param {Float64Array|Float32Array} points — xyz
     * @returns {Float64Array} xyzw
     */
    lift(points) {
        const lifted = new Float64Array(4 * points.length / 3), {_center: center, _unit: unit} = this;
        for (let i = 0, o = 0; i < points.length; i += 3, o += 4) {
            let x = (points[i] - center[0]) / unit, y = (points[i + 1] - center[1]) / unit;
            let z = (points[i + 2] - center[2]) / unit;
            const distance = Math.hypot(x, y, z), inside = Math.min(1, EDGE * RIM / (distance || 1));
            x *= inside;
            y *= inside;
            z *= inside;
            // La recta que va del ojo (w = EYE) al punto (w = 0) corta a la esfera dos veces: se toma la más lejana
            const s = x * x + y * y + z * z, e = EYE * EYE;
            const t = (e + Math.sqrt(Math.max(0, e * e - (s + e) * (e - 1)))) / (s + e);
            lifted[o] = t * x;
            lifted[o + 1] = t * y;
            lifted[o + 2] = t * z;
            lifted[o + 3] = EYE * (1 - t);
        }
        return lifted;
    }

    /**
     * Lleva otros puntos con el mismo giro que el nudo.
     * @param {Float64Array} lifted — xyzw, de lift()
     * @param {Float64Array|Float32Array} out — recibe xyz
     */
    project(lifted, out) {
        const angle = this._angle;
        const [c1, c2] = TURNS.map((n) => Math.cos(n * angle)), [s1, s2] = TURNS.map((n) => Math.sin(n * angle));
        const {_unit: unit} = this, center = this._center.map((v, c) => v + this._shift[c]);
        for (let i = 0, o = 0; i < lifted.length; i += 4, o += 3) {
            const w = lifted[i] * s1 + lifted[i + 3] * c1;
            const x = lifted[i] * c1 - lifted[i + 3] * s1;
            const y = lifted[i + 1] * c2 - w * s2;
            const k = unit * EYE / (EYE - (lifted[i + 1] * s2 + w * c2));
            out[o] = center[0] + k * x;
            out[o + 1] = center[1] + k * y;
            out[o + 2] = center[2] + k * lifted[i + 2];
        }
    }
}

/**
 * Centro de la caja que lo contiene, y distancia de ahí al punto más lejano.
 * @param {Float64Array} p — xyz de cada punto
 */
function box(p) {
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.length; i++) {
        low[i % 3] = Math.min(low[i % 3], p[i]);
        high[i % 3] = Math.max(high[i % 3], p[i]);
    }
    const center = low.map((v, c) => (v + high[c]) / 2);
    let reach = 0;
    for (let i = 0; i < p.length; i += 3) {
        reach = Math.max(reach, Math.hypot(p[i] - center[0], p[i + 1] - center[1], p[i + 2] - center[2]));
    }
    return {center, reach};
}
