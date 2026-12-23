/**
 * Untangler — Desata un nudo en cuatro dimensiones, sin que la cuerda se toque nunca.
 *
 * En cuatro dimensiones todo nudo se deshace: dos tramos que en el espacio chocarían pasan uno al lado del otro si
 * tienen distinta altura en w. Se hace en dos etapas (ver Stage):
 *   - subir: cada cuerda sube por una mitad y baja por la otra. Así, a cada altura hay solo dos puntos de ella, y
 *     nada impide que se redondee. Mientras tanto va hacia un círculo, y las cuerdas distintas se corren a los
 *     costados;
 *   - bajar: ya redondas y separadas, vuelven todas a w = 0, el espacio de siempre.
 *
 * Lo que se ve es la proyección, sin w: ahí los tramos sí se atraviesan, y por eso el nudo cambia.
 *
 * La garantía de Relaxer vale igual en cuatro dimensiones: entre dos lados a distancia d cabe una franja de ese
 * ancho, perpendicular al segmento más corto que los une, y si ningún vértice avanza hacia el otro lado más que
 * SAFETY · d la franja no se cierra.
 */

import {ropeCenter} from '../geometry/curves.js';
import {rotateVectors} from '../geometry/rotation.js';
import {segmentDistance4} from '../geometry/segments.js';
import {axisVector, cross, dot, unit} from '../geometry/vectors.js';

/** Fracción de la distancia que puede avanzar cada lado hacia el otro, y margen para el redondeo, en lados. */
const SAFETY = 0.45, MIN_CLEARANCE = 1e-4;
/** Movimiento máximo por paso, en lados. Al subir es mucho menor, para que se vea pasar un tramo a través de otro. */
const MAX_STEP = 0.4, LIFT_MAX_STEP = 0.03;
/** Distancia entre lados no vecinos a la que empiezan a empujarse, y con cuánta fuerza. */
const CONTACT = 0.8, CONTACT_STRENGTH = 0.5;
/** Más lejos que esto, dos lados no llegan a tocarse en un paso. */
const GUARD_RANGE = Math.max(CONTACT, MAX_STEP / SAFETY + MIN_CLEARANCE);

const SPRING = 0.4, MOMENTUM = 0.9;
/** Rigidez: cada vértice va hacia el medio de sus vecinos. */
const BENDING = 0.1;
/**
 * Fuerza hacia el círculo de cada cuerda, y su tope. Con rigidez a distancia también se redondea, pero comprime a la
 * cuerda donde está muy curvada, y la arruga.
 */
const ROUNDING = 0.002, MAX_ROUNDING = 0.02;
/** Un armónico menor que esto, en lados, no da una dirección. */
const NO_DIRECTION = 1e-6;

/** La repulsión entre vértices no vecinos cae como 1/d³. Entre cuerdas distintas, solo hasta REPULSION_RANGE lados. */
const REPULSION = 0.15, MAX_REPULSION = 0.5, REPULSION_GAP = 2, REPULSION_RANGE = 3;

/** Hasta qué altura sube cada cuerda, en partes de su largo, y con cuánta fuerza sube y baja. */
const LIFT = 0.08, LIFT_STRENGTH = 0.02, FLATTEN_STRENGTH = 0.01;
/** Pasos que dura la subida, como mínimo. */
const LIFT_STEPS = 600;
/** Fuerza que separa a las cuerdas distintas, y lugar que queda entre ellas, en lados. */
const PARTING = 0.02, PARTING_GAP = 1.5;
/** La separación afloja en los últimos lados que faltan: de golpe, las haría vibrar sin fin. */
const PARTING_EASE = 2;
/** Falta tan poco, en lados, que ya se las da por separadas. */
const PARTED = 0.5;
/** Con los centros más cerca que esto, en lados, no hay una dirección clara en la que separarlas. */
const SAME_CENTER = 0.5;

/**
 * Altura, en lados, que se ve con la mitad del color. Los tramos se cruzan cerca de w = 0: ahí hay que distinguirlos.
 */
const HALF_COLOR = 1;

/** Se da por terminado con menos movimiento por paso, y menos altura, que estos: en lados. */
const SETTLED_MOVEMENT = 2e-3, SETTLED_HEIGHT = 0.05;

/** @enum {string} */
export const Stage = Object.freeze({LIFTING: 'lifting', FLATTENING: 'flattening', DONE: 'done'});

export class Untangler {
    /** @param {import('../knots/knot.js').Knot} knot — se modifica en el lugar: queda la proyección */
    constructor(knot) {
        const n = knot.vertexCount;
        this.knot = knot;
        this.stage = Stage.LIFTING;
        this.steps = 0;
        /** Distancia mínima en 4D entre lados no vecinos en el último paso, hasta GUARD_RANGE. */
        this.clearance = GUARD_RANGE;
        /** Altura de cada vértice en w, comprimida a −1..1: ver HALF_COLOR. */
        this.heights = new Float64Array(n);
        /** xyzw por vértice. */
        this._points = new Float64Array(4 * n);
        for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) this._points[4 * i + c] = knot.positions[3 * i + c];
        this._target = Float64Array.from({length: n}, (_, i) => {
            const {start, count} = knot.components[knot.componentOf[i]];
            return LIFT * count * Math.cos(2 * Math.PI * (i - start) / count);
        });
        this._velocity = new Float64Array(4 * n);
        this._force = new Float64Array(4 * n);
        this._contact = new Float64Array(6);
        this._scale = new Float64Array(n);
        /** Topes de este paso, uno por vértice y lado cercano: ver _addLimit. */
        this._limits = [];
        this._limitCount = 0;
    }

    step() {
        if (this.stage === Stage.DONE) return;
        this._force.fill(0);
        this._addElasticity();
        this._addRepulsion();
        this._addRounding();
        this._addLift();
        const parted = this._partComponents();
        this._guard();
        const movement = this._move();
        this._project();
        this.steps++;
        if (this.stage === Stage.LIFTING) {
            if (parted && this.steps >= LIFT_STEPS) this.stage = Stage.FLATTENING;
            return;
        }
        if (movement < SETTLED_MOVEMENT && this._height() < SETTLED_HEIGHT) this.stage = Stage.DONE;
    }

    /**
     * Gira lo que se ve, sin cambiar las alturas ni interrumpir el movimiento.
     * @param {number[]} axis — unitario
     * @param {number} angle — radianes
     */
    rotate(axis, angle) {
        for (const vectors of [this._points, this._velocity]) {
            const flat = new Float64Array(3 * this.knot.vertexCount);
            for (let i = 0; i < flat.length; i++) flat[i] = vectors[4 * Math.floor(i / 3) + i % 3];
            rotateVectors(flat, axis, angle);
            for (let i = 0; i < flat.length; i++) vectors[4 * Math.floor(i / 3) + i % 3] = flat[i];
        }
        this._project();
    }

    // ─── Fuerzas ──────────────────────────────────────────────────────────

    _addElasticity() {
        const {_points: q, _force: f} = this, {vertexCount: n, next, previous} = this.knot;
        for (let i = 0; i < n; i++) {
            const a = 4 * i, b = 4 * next[i];
            const length = Math.hypot(q[b] - q[a], q[b + 1] - q[a + 1], q[b + 2] - q[a + 2], q[b + 3] - q[a + 3]);
            const k = length > 0 ? SPRING * (length - 1) / length : 0;
            for (let c = 0; c < 4; c++) {
                const pull = k * (q[b + c] - q[a + c]);
                f[a + c] += pull;
                f[b + c] -= pull;
            }
            const z = 4 * previous[i];
            for (let c = 0; c < 4; c++) {
                const bend = BENDING * (q[z + c] - 2 * q[a + c] + q[b + c]);
                f[a + c] += 2 * bend;
                f[z + c] -= bend;
                f[b + c] -= bend;
            }
        }
    }

    /**
     * Lleva cada vértice, sin cambiar su altura, a su lugar en el círculo que mejor sigue a su cuerda: el de su primer
     * armónico, con lados de largo 1.
     */
    _addRounding() {
        const {_points: q, _force: f} = this;
        for (const {start, count} of this.knot.components) {
            const {center} = this._ball({start, count}), cosine = [0, 0, 0], sine = [0, 0, 0];
            const turn = 2 * Math.PI / count, radius = count / (2 * Math.PI);
            for (let k = 0; k < count; k++) {
                for (let c = 0; c < 3; c++) {
                    cosine[c] += 2 * Math.cos(turn * k) * q[4 * (start + k) + c] / count;
                    sine[c] += 2 * Math.sin(turn * k) * q[4 * (start + k) + c] / count;
                }
            }
            const [u, v] = planeOf(cosine, sine);
            for (let k = 0; k < count; k++) {
                const a = 4 * (start + k), x = radius * Math.cos(turn * k), y = radius * Math.sin(turn * k);
                const away = [0, 1, 2].map((c) => center[c] + x * u[c] + y * v[c] - q[a + c]);
                const strength = Math.min(ROUNDING, MAX_ROUNDING / (Math.hypot(...away) || 1));
                for (let c = 0; c < 3; c++) f[a + c] += strength * away[c];
            }
        }
    }

    _addRepulsion() {
        const {_points: q, _force: f} = this, {vertexCount: n, components, componentOf} = this.knot;
        for (let i = 0; i < n; i++) {
            const {start, count} = components[componentOf[i]], a = 4 * i;
            for (let j = i + 1; j < n; j++) {
                const same = j < start + count, gap = j - i;
                if (same && (gap <= REPULSION_GAP || count - gap <= REPULSION_GAP)) continue;
                const b = 4 * j;
                const x = q[a] - q[b], y = q[a + 1] - q[b + 1], z = q[a + 2] - q[b + 2], w = q[a + 3] - q[b + 3];
                const d2 = x * x + y * y + z * z + w * w;
                if (d2 === 0 || (!same && d2 > REPULSION_RANGE * REPULSION_RANGE)) continue;
                const d = Math.sqrt(d2), k = Math.min(REPULSION / (d2 * d), MAX_REPULSION) / d;
                f[a] += k * x;
                f[a + 1] += k * y;
                f[a + 2] += k * z;
                f[a + 3] += k * w;
                f[b] -= k * x;
                f[b + 1] -= k * y;
                f[b + 2] -= k * z;
                f[b + 3] -= k * w;
            }
        }
    }

    /** En w: de a poco hasta la altura de cada vértice al subir, y hacia 0 al bajar. */
    _addLift() {
        const lifting = this.stage === Stage.LIFTING, strength = lifting ? LIFT_STRENGTH : FLATTEN_STRENGTH;
        const progress = Math.min(1, this.steps / LIFT_STEPS);
        for (let i = 0; i < this._target.length; i++) {
            const target = lifting ? progress * this._target[i] : 0;
            this._force[4 * i + 3] += strength * (target - this._points[4 * i + 3]);
        }
    }

    /**
     * Corre a los costados a las cuerdas cuyas proyecciones se superponen.
     * @returns {boolean} ya están todas separadas
     */
    _partComponents() {
        const {components} = this.knot, balls = components.map((component) => this._ball(component));
        let parted = true;
        for (let a = 0; a < balls.length; a++) {
            for (let b = a + 1; b < balls.length; b++) {
                let away = balls[a].center.map((v, c) => v - balls[b].center[c]), distance = Math.hypot(...away);
                const missing = balls[a].radius + balls[b].radius + PARTING_GAP - distance;
                if (missing <= 0) continue;
                if (missing > PARTED) parted = false;
                if (distance < SAME_CENTER) {
                    // Una dirección distinta para cada par
                    const angle = 2 * Math.PI * (a + b) / balls.length;
                    away = [Math.cos(angle), Math.sin(angle), 0];
                    distance = 1;
                }
                const strength = PARTING * Math.min(1, missing / PARTING_EASE) / distance;
                this._push(components[a], away, strength);
                this._push(components[b], away, -strength);
            }
        }
        return parted;
    }

    /**
     * Centro y radio de lo que se ve de una cuerda.
     * @param {import('../knots/knot.js').Component} component
     */
    _ball({start, count}) {
        const q = this._points, center = [0, 0, 0];
        for (let i = start; i < start + count; i++) for (let c = 0; c < 3; c++) center[c] += q[4 * i + c] / count;
        let radius = 0;
        for (let i = start; i < start + count; i++) {
            const a = 4 * i;
            radius = Math.max(radius, Math.hypot(q[a] - center[0], q[a + 1] - center[1], q[a + 2] - center[2]));
        }
        return {center, radius};
    }

    /**
     * Empuja una cuerda entera, sin cambiar su altura.
     * @param {import('../knots/knot.js').Component} component
     * @param {number[]} direction — xyz
     * @param {number} strength
     */
    _push({start, count}, direction, strength) {
        for (let i = start; i < start + count; i++) {
            for (let c = 0; c < 3; c++) this._force[4 * i + c] += strength * direction[c];
        }
    }

    // ─── Movimiento seguro ────────────────────────────────────────────────

    /** Anota cuánto puede acercarse cada vértice a los lados cercanos, y suma las fuerzas de contacto. */
    _guard() {
        const {_points: q, _contact: contact, _force: f} = this, {vertexCount: n, next} = this.knot;
        const halves = this._scale;   // libre hasta _move()
        for (let i = 0; i < n; i++) {
            const a = 4 * i, b = 4 * next[i];
            halves[i] = Math.hypot(q[b] - q[a], q[b + 1] - q[a + 1], q[b + 2] - q[a + 2], q[b + 3] - q[a + 3]) / 2;
        }
        this._limitCount = 0;
        this.clearance = GUARD_RANGE;
        for (let i = 0; i < n; i++) {
            const i2 = next[i];
            for (let j = i + 1; j < n; j++) {
                const j2 = next[j];
                if (j === i2 || j2 === i) continue;
                // Con los puntos medios más lejos que esto, los lados no pueden estar en rango
                const near = halves[i] + halves[j] + GUARD_RANGE;
                let square = 0;
                for (let c = 0; c < 4; c++) {
                    square += ((q[4 * i + c] + q[4 * i2 + c] - q[4 * j + c] - q[4 * j2 + c]) / 2) ** 2;
                }
                if (square >= near * near) continue;
                const d = segmentDistance4(q, i, i2, j, j2, contact);
                if (d >= GUARD_RANGE) continue;
                this.clearance = Math.min(this.clearance, d);
                if (d < CONTACT && d > 0) {
                    const [s, t] = contact;
                    for (let c = 0; c < 4; c++) {
                        const push = CONTACT_STRENGTH * (CONTACT - d) / d * contact[2 + c];
                        f[4 * i + c] += (1 - s) * push;
                        f[4 * i2 + c] += s * push;
                        f[4 * j + c] -= (1 - t) * push;
                        f[4 * j2 + c] -= t * push;
                    }
                }
                this._addLimit(i, d, -1);
                this._addLimit(i2, d, -1);
                this._addLimit(j, d, 1);
                this._addLimit(j2, d, 1);
            }
        }
    }

    /**
     * Tope para un vértice de un lado del par en `_contact`; `sign` orienta la normal hacia el otro.
     * @param {number} vertex
     * @param {number} d — distancia entre los dos lados
     * @param {1|-1} sign
     */
    _addLimit(vertex, d, sign) {
        // Los objetos se reusan de un paso al otro
        const limit = this._limits[this._limitCount++] ??= {vertex: 0, normal: new Float64Array(4), safe: 0};
        limit.vertex = vertex;
        for (let c = 0; c < 4; c++) limit.normal[c] = d > 0 ? sign * this._contact[2 + c] / d : 0;
        limit.safe = SAFETY * Math.max(0, d - MIN_CLEARANCE);
    }

    /** Integra con inercia, respetando los topes. @returns {number} lo que se movió el vértice que más se movió */
    _move() {
        const {_points: q, _velocity: v, _force: f, _scale: scale} = this;
        const max = this.stage === Stage.LIFTING ? LIFT_MAX_STEP : MAX_STEP;
        for (let i = 0; i < scale.length; i++) {
            const a = 4 * i;
            for (let c = 0; c < 4; c++) v[a + c] = MOMENTUM * v[a + c] + f[a + c];
            const size = Math.hypot(v[a], v[a + 1], v[a + 2], v[a + 3]);
            scale[i] = size > max ? max / size : 1;
        }
        for (let k = 0; k < this._limitCount; k++) {
            const {vertex, normal, safe} = this._limits[k], a = 4 * vertex;
            const approach = v[a] * normal[0] + v[a + 1] * normal[1] + v[a + 2] * normal[2] + v[a + 3] * normal[3];
            if (approach > safe) scale[vertex] = Math.min(scale[vertex], safe / approach);
        }
        let most = 0;
        for (let i = 0; i < scale.length; i++) {
            const a = 4 * i;
            for (let c = 0; c < 4; c++) q[a + c] += v[a + c] *= scale[i];
            most = Math.max(most, Math.hypot(v[a], v[a + 1], v[a + 2], v[a + 3]));
        }
        return most;
    }

    // ─── Proyección ───────────────────────────────────────────────────────

    /** Pasa al nudo lo que se ve, con su centro en el origen, y anota las alturas. */
    _project() {
        const {_points: q, heights} = this, {positions: p, next} = this.knot;
        for (let i = 0; i < heights.length; i++) for (let c = 0; c < 3; c++) p[3 * i + c] = q[4 * i + c];
        const center = ropeCenter(p, next);
        for (let i = 0; i < heights.length; i++) {
            for (let c = 0; c < 3; c++) p[3 * i + c] = q[4 * i + c] -= center[c];
            const height = q[4 * i + 3];
            heights[i] = height / (HALF_COLOR + Math.abs(height));
        }
    }

    /** Lo más lejos que queda un vértice de w = 0, en lados. */
    _height() {
        let height = 0;
        for (let a = 3; a < this._points.length; a += 4) height = Math.max(height, Math.abs(this._points[a]));
        return height;
    }
}

/**
 * Dos direcciones perpendiculares y unitarias en el plano de otras dos, o cerca si no lo definen.
 * @param {number[]} a — xyz
 * @param {number[]} b — xyz
 * @returns {[number[], number[]]}
 */
function planeOf(a, b) {
    const u = Math.hypot(...a) > NO_DIRECTION ? unit(a) : axisVector(0);
    const along = dot(b, u), rest = b.map((v, c) => v - along * u[c]);
    if (Math.hypot(...rest) > NO_DIRECTION) return [u, unit(rest)];
    const axis = [0, 1, 2].reduce((best, c) => (Math.abs(u[c]) < Math.abs(u[best]) ? c : best));
    return [u, unit(cross(u, axisVector(axis)))];
}
