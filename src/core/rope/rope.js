/**
 * Rope — Una o más cuerdas abiertas, con cuerpo, tensión y fricción, que se atan entre sí o a un poste.
 *
 * Es otra cosa que la relajación de los nudos cerrados (core/dynamics): acá hay velocidad y fuerzas de verdad, y nada
 * impide que la cuerda se escape por una punta. El lado mide 1, cada vértice pesa 1 y el poste está sobre el eje z.
 *
 * Con torsión, cada lado gira sobre su eje, y entre uno y el siguiente queda una torsión. Al doblarse la cuerda la
 * torsión también cambia, y a la inversa (Bergou y otros, «Discrete Viscous Threads», 2010).
 */

import {cross, dot, unit} from '../geometry/vectors.js';
import {Contacts, ROPE_RADIUS, SPIN_INERTIA} from './contacts.js';

/** Lo que avanza el tiempo en cada paso. */
export const TIME_STEP = 0.012;
const STRETCH = 1000, STRETCH_DAMPING = 3;
const BENDING = 8;
/** Dos tercios de la flexión: la de un cilindro macizo que no cambia de volumen. */
const TWISTING = BENDING * 2 / 3, TWIST_DAMPING = 0.3;
/** Fracción de la velocidad que se pierde por unidad de tiempo: el aire. */
const DRAG = 0.03;
const MAX_SPEED = 6;
/** Una recta menos alineada que esto con el eje z sirve para buscarle una perpendicular. */
const ALIGNED = 0.9;
/** Hasta dónde llega la mano que empuja, desde el poste. */
const PUSH_REACH = 2 * ROPE_RADIUS;

export class Rope {
    /**
     * @param {number[][][]} strands — de cada cuerda, sus vértices, a distancia 1
     * @param {{post?: number, bars?: readonly import('./contacts.js').Crossbar[], friction?: number, twists?: boolean,
     *   hitch?: {from: number, to: number}}} [options] — radio del poste (0: no hay), sus trabas, fricción, si la
     *   cuerda se tuerce y rueda, y los vértices del nudo que la mano puede correr
     */
    constructor(strands, {post = 0, bars = [], friction = 0, twists = false, hitch} = {}) {
        const points = strands.flat();
        this.count = points.length;
        this.friction = friction;
        this.twists = twists;
        this.positions = Float64Array.from(points.flat());
        this.velocities = new Float64Array(3 * this.count);
        this.forces = new Float64Array(3 * this.count);
        /** Por vértice: a qué cuerda pertenece, y si es el último. El lado que empezaría en él no existe. */
        this.strandOf = Uint8Array.from(strands.flatMap((strand, k) => strand.map(() => k)));
        this.isLast = Uint8Array.from(strands.flatMap(({length}) => Array.from({length}, (_, i) => i === length - 1)));
        /** Vértices de las puntas: el primero y el último de cada cuerda. */
        this.ends = [...this.isLast].flatMap((last, i) => (last ? [i] : i === 0 || this.isLast[i - 1] ? [i] : []));
        /** Por punta: la fuerza con que se tira de ella, xyz; null: está suelta. */
        this.pulls = this.ends.map(() => null);
        /**
         * Fuerza de la mano que empuja lo que rodea el poste, a lo largo de él, o el nudo `hitch`, hacia x; se reparte
         * entre los vértices.
         */
        this.push = 0;
        this._hitch = hitch;
        this._post = post;
        this.bars = bars;
        /** Por lado. */
        this.tension = new Float64Array(this.count);
        this.spins = new Float64Array(this.count);
        this._torques = new Float64Array(this.count);
        /** Por vértice, en radianes: cuánto gira un lado respecto del anterior. */
        this.twist = new Float64Array(this.count);
        /** Por cuerda: una dirección pegada a su primer lado, para ver cómo gira. */
        this.marks = strands.map((_, k) => perpendicularTo(this.direction(this.ends[2 * k])));
        this._contacts = new Contacts(this, post, bars);
        this._hold = () => this._holdEnds();
    }

    /** Cuánto se meten las hebras una en la otra, en diámetros. */
    get deepest() {
        return this._contacts.deepest;
    }

    /**
     * Dirección de un lado, unitaria.
     * @param {number} edge
     */
    direction(edge) {
        const p = this.positions, a = 3 * edge;
        return unit([p[a + 3] - p[a], p[a + 4] - p[a + 1], p[a + 5] - p[a + 2]]);
    }

    /**
     * Dónde está una punta.
     * @param {number} end — su lugar en `ends`
     */
    tip(end) {
        const a = 3 * this.ends[end];
        return [this.positions[a], this.positions[a + 1], this.positions[a + 2]];
    }

    /** A qué altura del poste está lo que lo rodea, en promedio. */
    get heightAtPost() {
        const near = this._atPost();
        return near.reduce((sum, i) => sum + this.positions[3 * i + 2], 0) / Math.max(1, near.length);
    }

    /** Dónde está el nudo `hitch`, sobre el eje x, en promedio. */
    get hitchPlace() {
        const {from, to} = this._hitch;
        let sum = 0;
        for (let i = from; i <= to; i++) sum += this.positions[3 * i];
        return sum / (to - from + 1);
    }

    step() {
        const {count, positions: p, velocities: v, forces: f, spins: w} = this;
        f.fill(0);
        this._stretch();
        this._bend();
        if (this.twists) this._twist();
        this._contacts.push(TIME_STEP);
        this.pulls.forEach((pull, k) => {
            if (pull) for (let c = 0; c < 3; c++) f[3 * this.ends[k] + c] += pull[c];
        });
        if (this.push) this._pushAlong();
        const keep = 1 - DRAG * TIME_STEP;
        for (let a = 0; a < 3 * count; a++) v[a] = keep * v[a] + TIME_STEP * f[a];
        if (this.twists) {
            for (let i = 0; i < count; i++) w[i] = keep * w[i] + TIME_STEP * this._torques[i] / SPIN_INERTIA;
        }
        this._holdEnds();
        this._contacts.rub(this._hold);
        for (let i = 0; i < count; i++) {
            const a = 3 * i, x = v[a], y = v[a + 1], z = v[a + 2];
            // Casi nunca hace falta: con el cuadrado alcanza para saberlo
            if (x * x + y * y + z * z > MAX_SPEED * MAX_SPEED) {
                const scale = Math.min(1, MAX_SPEED / Math.hypot(x, y, z));
                for (let c = a; c < a + 3; c++) v[c] *= scale;
            }
            for (let c = a; c < a + 3; c++) p[c] += TIME_STEP * v[c];
        }
        if (this.twists) this._turnMarks();
    }

    /** La mano que tira de una punta no la deja girar. */
    _holdEnds() {
        this.pulls.forEach((pull, k) => {
            if (pull) this.spins[k % 2 ? this.ends[k] - 1 : this.ends[k]] = 0;
        });
    }

    /** Por traba del poste: la fuerza con que frena a la cuerda; 0 si nada la toca. */
    get barForces() {
        return this._contacts.barForces;
    }

    /** Vértices que están contra el poste. */
    _atPost() {
        const {count, positions: p} = this, near = [];
        for (let i = 0; i < count; i++) {
            if (Math.hypot(p[3 * i], p[3 * i + 1]) < this._post + PUSH_REACH) near.push(i);
        }
        return near;
    }

    /** Empuja el nudo, o lo que está contra el poste, como una mano que lo desliza. */
    _pushAlong() {
        if (this._hitch) {
            const {from, to} = this._hitch;
            for (let i = from; i <= to; i++) this.forces[3 * i] += this.push / (to - from + 1);
            return;
        }
        const near = this._atPost();
        for (const i of near) this.forces[3 * i + 2] += this.push / near.length;
    }

    _stretch() {
        const {count, positions: p, velocities: v, forces: f, tension, isLast} = this;
        for (let i = 0; i + 1 < count; i++) {
            if (isLast[i]) continue;
            const a = 3 * i, b = a + 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2];
            const length = Math.hypot(x, y, z);
            const opening = ((v[b] - v[a]) * x + (v[b + 1] - v[a + 1]) * y + (v[b + 2] - v[a + 2]) * z) / length;
            tension[i] = STRETCH * (length - 1);
            const k = (tension[i] + STRETCH_DAMPING * opening) / length;
            f[a] += k * x;
            f[a + 1] += k * y;
            f[a + 2] += k * z;
            f[b] -= k * x;
            f[b + 1] -= k * y;
            f[b + 2] -= k * z;
        }
    }

    _bend() {
        const {count, positions: p, forces: f, isLast} = this;
        for (let i = 1; i + 1 < count; i++) {
            if (isLast[i] || isLast[i - 1]) continue;
            for (let a = 3 * i; a < 3 * i + 3; a++) {
                const d = BENDING * (p[a - 3] - 2 * p[a] + p[a + 3]);
                f[a - 3] -= d;
                f[a] += 2 * d;
                f[a + 3] -= d;
            }
        }
    }

    /** Avanza la torsión de cada vértice, y suma la fuerza con que la cuerda trata de deshacerla. */
    _twist() {
        const {count, positions: p, velocities: v, forces: f, spins: w, twist, _torques: torques, isLast} = this;
        torques.fill(0);
        for (let i = 1; i + 1 < count; i++) {
            if (isLast[i] || isLast[i - 1]) continue;
            const a = 3 * i;
            const ex = p[a] - p[a - 3], ey = p[a + 1] - p[a - 2], ez = p[a + 2] - p[a - 1];
            const gx = p[a + 3] - p[a], gy = p[a + 4] - p[a + 1], gz = p[a + 5] - p[a + 2];
            const e = Math.hypot(ex, ey, ez), g = Math.hypot(gx, gy, gz);
            // Binormal de la curvatura: mover un lado cambia la torsión en la mitad de ella, dividida por su largo
            const k = 2 / (e * g + ex * gx + ey * gy + ez * gz);
            const bx = k * (ey * gz - ez * gy), by = k * (ez * gx - ex * gz), bz = k * (ex * gy - ey * gx);
            const s = 0.5 / e, t = 0.5 / g;
            const bending = s * (bx * (v[a] - v[a - 3]) + by * (v[a + 1] - v[a - 2]) + bz * (v[a + 2] - v[a - 1]))
                + t * (bx * (v[a + 3] - v[a]) + by * (v[a + 4] - v[a + 1]) + bz * (v[a + 5] - v[a + 2]));
            const rate = w[i] - w[i - 1] + bending;
            twist[i] += TIME_STEP * rate;
            const torque = TWISTING * twist[i] + TWIST_DAMPING * rate;
            torques[i] -= torque;
            torques[i - 1] += torque;
            const before = torque * s, after = torque * t;
            f[a - 3] += before * bx;
            f[a - 2] += before * by;
            f[a - 1] += before * bz;
            f[a] += (after - before) * bx;
            f[a + 1] += (after - before) * by;
            f[a + 2] += (after - before) * bz;
            f[a + 3] -= after * bx;
            f[a + 4] -= after * by;
            f[a + 5] -= after * bz;
        }
    }

    _turnMarks() {
        this.marks.forEach((mark, k) => {
            const edge = this.ends[2 * k], axis = this.direction(edge), along = dot(mark, axis);
            const flat = unit(mark.map((v, c) => v - along * axis[c])), side = cross(axis, flat);
            const angle = TIME_STEP * this.spins[edge], cos = Math.cos(angle), sin = Math.sin(angle);
            this.marks[k] = flat.map((v, c) => cos * v + sin * side[c]);
        });
    }
}

/**
 * Alguna dirección perpendicular, unitaria.
 * @param {number[]} axis — unitario
 */
const perpendicularTo = (axis) => unit(cross(axis, Math.abs(axis[2]) < ALIGNED ? [0, 0, 1] : [0, 1, 0]));
