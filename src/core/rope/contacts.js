/**
 * Contacts — Dónde se tocan las hebras entre sí y con el poste: cuánto se aprietan, y la fricción.
 *
 * La fricción es un impulso que frena el deslizamiento sin pasar de μ · N. Por eso también es estática: si la fuerza no
 * alcanza, la hebra queda quieta en vez de correrse despacio. Actúa en la superficie: si la cuerda puede torcerse, una
 * hebra que roza a otra también la hace rodar.
 */

export const ROPE_RADIUS = 1;
const ROPE_DIAMETER = 2 * ROPE_RADIUS;
/** Fuerza por unidad que se aplastan, y la que frena el rebote. */
const STIFFNESS = 500, DAMPING = 4;
/** Lados siguientes que están cerca solo por ser de la misma vuelta. */
const SAME_TURN = 4;
/** Cada cuántos pasos se buscan los pares que podrían tocarse, y con cuánto lugar de más. */
const SEARCH_EVERY = 12, SEARCH_ROOM = 1;
/** Por paso: con menos vueltas, la fricción de un contacto deshace la de otro. */
const FRICTION_ROUNDS = 6;
/** Inercia de un lado al girar sobre su eje: la de un cilindro macizo de masa 1. */
export const SPIN_INERTIA = ROPE_RADIUS * ROPE_RADIUS / 2;
/**
 * Resistencia a rodar, en radios por la fuerza con que se aprietan. Es una suposición: no hay un valor publicado para
 * una cuerda. Con 0, el nudo de la abuela no aguanta nunca; de 0,05 a 0,2 el llano siempre aguanta más que él.
 */
const ROLLING = 0.05;
/** Seno al cuadrado del ángulo entre dos lados, por debajo del cual se toman por paralelos. */
const PARALLEL = 1e-9;
const SLOWEST_ROLL = 1e-9;
/**
 * Holgura al comparar cuadrados, que se calculan más rápido que una distancia. Lo que queda cerca del límite se mide
 * con la distancia: así el resultado es exactamente el mismo.
 */
const SLACK = 1 + 1e-9;

/** Al intervalo 0..1. @param {number} v */
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * Un contacto. Se reusan de un paso al otro, para no crear miles por cuadro.
 * @typedef {Object} Contact
 * @property {number} i — lado que toca
 * @property {number} j — el otro lado; −1, el poste o su traba
 * @property {number} a — dónde empieza en los arrays el vértice inicial de `i`; en el poste, el vértice que lo toca
 * @property {number} b — ídem, el de `j`
 * @property {number} s — 0..1 sobre `i`
 * @property {number} t — 0..1 sobre `j`
 * @property {number[]} normal — unitaria, hacia `i`
 * @property {number[]} first — una dirección tangente: hacia donde va la superficie de `i` si gira
 * @property {number[]} second — la otra
 * @property {number} limit — el mayor impulso de fricción
 * @property {number} rollLimit — ídem, para frenar el giro
 * @property {number} rolled — lo que ya se usó de `rollLimit` en este paso
 * @property {number} depth — cuánto se meten
 * @property {number[]} alongI — dirección del lado `i`, unitaria
 * @property {number[]} alongJ — ídem, la de `j`; en el poste, cero
 * @property {number[]} other — hacia donde va la superficie de `j` si gira
 * @property {number} spinI — cuánto mueve la superficie el giro de `i`, sobre `first`
 * @property {number} spinJ1 — ídem, el de `j`
 * @property {number} spinJ2 — ídem, sobre `second`
 * @property {number} impulse1 — el que ya dio la fricción en este paso, sobre `first`
 * @property {number} impulse2 — ídem, sobre `second`
 * @property {number} inv11 — de la inversa de la matriz de masas: del deslizamiento al impulso que lo frena
 * @property {number} inv12
 * @property {number} inv22
 */

/**
 * Una barra que atraviesa el poste cerca de un extremo: ahí queda como una T.
 * @typedef {Object} Crossbar
 * @property {number} radius
 * @property {number} height — sobre el eje z
 * @property {number} half — desde el poste hasta cada punta
 * @property {number[]} way — hacia dónde va, unitaria y perpendicular al poste
 */

export class Contacts {
    /**
     * @param {import('./rope.js').Rope} rope
     * @param {number} post — radio del poste, un cilindro sobre el eje z; 0: no hay
     * @param {readonly Crossbar[]} bars
     */
    constructor(rope, post, bars) {
        this._rope = rope;
        this._post = post;
        this._bars = bars;
        /** Por traba: la fuerza con que frena a la cuerda a lo largo del poste; 0 si nada la toca. */
        this.barForces = bars.map(() => 0);
        this._pairs = [];
        /** @type {Contact[]} */
        this._contacts = [];
        this._count = 0;
        this._untilSearch = 0;
    }

    /** Cuánto se meten las hebras una en la otra, en diámetros. */
    get deepest() {
        let deepest = 0;
        for (let k = 0; k < this._count; k++) deepest = Math.max(deepest, this._contacts[k].depth);
        return deepest / ROPE_DIAMETER;
    }

    /**
     * Busca los contactos y suma a las fuerzas lo que se empujan.
     * @param {number} dt — del paso
     */
    push(dt) {
        if (this._untilSearch-- <= 0) {
            this._untilSearch = SEARCH_EVERY - 1;
            this._findPairs();
        }
        this._count = 0;
        this._pushStrands(dt);
        if (this._post > 0) this._pushPost(dt);
        this._bars.forEach((bar, k) => {
            this.barForces[k] = this._pushBar(bar, dt);
        });
    }

    /**
     * Frena sobre las velocidades lo que se desliza.
     * @param {() => void} hold — vuelve a fijar lo que está sostenido
     */
    rub(hold) {
        for (let round = 0; round < FRICTION_ROUNDS; round++) {
            for (let k = 0; k < this._count; k++) this._rubOne(this._contacts[k]);
            hold();
        }
    }

    _findPairs() {
        const {count, positions: p, isLast, strandOf} = this._rope, pairs = this._pairs;
        const reach = (ROPE_DIAMETER + 1 + SEARCH_ROOM) ** 2;
        pairs.length = 0;
        for (let i = 0; i + 1 < count; i++) {
            if (isLast[i]) continue;
            const a = 3 * i, x = p[a] + p[a + 3], y = p[a + 1] + p[a + 4], z = p[a + 2] + p[a + 5];
            for (let j = i + 1; j + 1 < count; j++) {
                if (isLast[j] || (j <= i + SAME_TURN && strandOf[i] === strandOf[j])) continue;
                const b = 3 * j, dx = x - p[b] - p[b + 3], dy = y - p[b + 1] - p[b + 4], dz = z - p[b + 2] - p[b + 5];
                // Son los puntos medios por 2: la distancia al cuadrado queda por 4
                if ((dx * dx + dy * dy + dz * dz) / 4 < reach) pairs.push(i, j);
            }
        }
    }

    /** @returns {Contact} */
    _nextContact() {
        return this._contacts[this._count++] ??= {
            i: 0, j: 0, a: 0, b: 0, s: 0, t: 0, limit: 0, rollLimit: 0, rolled: 0, depth: 0,
            normal: [0, 0, 0], first: [0, 0, 0], second: [0, 0, 0], other: [0, 0, 0],
            alongI: [0, 0, 0], alongJ: [0, 0, 0],
            spinI: 0, spinJ1: 0, spinJ2: 0, impulse1: 0, impulse2: 0, inv11: 0, inv12: 0, inv22: 0,
        };
    }

    /** @param {number} dt */
    _pushStrands(dt) {
        const {positions: p, velocities: v, forces: f} = this._rope, pairs = this._pairs;
        for (let k = 0; k < pairs.length; k += 2) {
            const i = pairs[k], j = pairs[k + 1], a = 3 * i, b = 3 * j;
            const ux = p[a + 3] - p[a], uy = p[a + 4] - p[a + 1], uz = p[a + 5] - p[a + 2];
            const wx = p[b + 3] - p[b], wy = p[b + 4] - p[b + 1], wz = p[b + 5] - p[b + 2];
            const rx = p[a] - p[b], ry = p[a + 1] - p[b + 1], rz = p[a + 2] - p[b + 2];
            const uu = ux * ux + uy * uy + uz * uz, ww = wx * wx + wy * wy + wz * wz;
            // Entre los puntos medios, por 2. Un lado mide a lo sumo (1 + su cuadrado) / 2: si ni así llegan, no hay
            // contacto
            const mx = 2 * rx + ux - wx, my = 2 * ry + uy - wy, mz = 2 * rz + uz - wz;
            const reach = 2 * ROPE_DIAMETER + 1 + (uu + ww) / 2;
            if (mx * mx + my * my + mz * mz > SLACK * reach * reach) continue;
            const uw = ux * wx + uy * wy + uz * wz;
            const ur = ux * rx + uy * ry + uz * rz, wr = wx * rx + wy * ry + wz * rz, det = uu * ww - uw * uw;
            // Si son paralelos cualquier punto sirve: el del medio no salta de una punta a la otra
            let s = det > PARALLEL ? clamp01((uw * wr - ur * ww) / det) : 0.5, t = (uw * s + wr) / ww;
            if (t < 0 || t > 1) {
                t = clamp01(t);
                s = clamp01((uw * t - ur) / uu);
            }
            const x = rx + s * ux - t * wx, y = ry + s * uy - t * wy, z = rz + s * uz - t * wz;
            if (x * x + y * y + z * z > SLACK * ROPE_DIAMETER * ROPE_DIAMETER) continue;
            const distance = Math.hypot(x, y, z);
            if (distance >= ROPE_DIAMETER || distance === 0) continue;
            const contact = this._nextContact(), {normal} = contact;
            contact.i = i;
            contact.j = j;
            contact.a = a;
            contact.b = b;
            contact.s = s;
            contact.t = t;
            normal[0] = x / distance;
            normal[1] = y / distance;
            normal[2] = z / distance;
            let opening = 0;
            for (let c = 0; c < 3; c++) {
                opening += normal[c] * ((1 - s) * v[a + c] + s * v[a + 3 + c] - (1 - t) * v[b + c] - t * v[b + 3 + c]);
            }
            const force = this._press(contact, ROPE_DIAMETER - distance, opening, dt);
            for (let c = 0; c < 3; c++) {
                f[a + c] += (1 - s) * force * normal[c];
                f[a + 3 + c] += s * force * normal[c];
                f[b + c] -= (1 - t) * force * normal[c];
                f[b + 3 + c] -= t * force * normal[c];
            }
            this._prepare(contact, (1 - s) ** 2 + s * s + (1 - t) ** 2 + t * t);
        }
    }

    /** @param {number} dt */
    _pushPost(dt) {
        const {count, positions: p} = this._rope, rest = this._post + ROPE_RADIUS;
        for (let i = 0; i < count; i++) {
            const x = p[3 * i], y = p[3 * i + 1];
            if (x * x + y * y > SLACK * rest * rest) continue;
            const distance = Math.hypot(x, y);
            if (distance < rest && distance > 0) this._pushFixed(i, rest - distance, x / distance, y / distance, 0, dt);
        }
    }

    /**
     * Lo mismo con una traba, que además tiene puntas.
     * @param {Crossbar} bar
     * @param {number} dt
     * @returns {number} con cuánta fuerza empuja a lo largo del poste
     */
    _pushBar({radius, height, half, way}, dt) {
        const {count, positions: p} = this._rope, rest = radius + ROPE_RADIUS;
        let along = 0;
        for (let i = 0; i < count; i++) {
            const z = p[3 * i + 2] - height;
            if (Math.abs(z) >= rest) continue;
            const near = Math.max(-half, Math.min(half, p[3 * i] * way[0] + p[3 * i + 1] * way[1]));
            const x = p[3 * i] - near * way[0], y = p[3 * i + 1] - near * way[1], distance = Math.hypot(x, y, z);
            if (distance >= rest || distance === 0) continue;
            along += z / distance * this._pushFixed(i, rest - distance, x / distance, y / distance, z / distance, dt);
        }
        return Math.abs(along);
    }

    /**
     * Un vértice contra algo que no se mueve.
     * @param {number} i — el vértice
     * @param {number} depth — cuánto se mete
     * @param {number} x — hacia dónde se lo empuja, unitario
     * @param {number} y
     * @param {number} z
     * @param {number} dt
     * @returns {number} con cuánta fuerza
     */
    _pushFixed(i, depth, x, y, z, dt) {
        const {velocities: v, forces: f, isLast} = this._rope, contact = this._nextContact(), {normal} = contact;
        const a = 3 * i;
        contact.i = isLast[i] ? i - 1 : i;
        contact.j = -1;
        contact.a = a;
        contact.b = -1;
        contact.s = contact.t = 0;
        normal[0] = x;
        normal[1] = y;
        normal[2] = z;
        const force = this._press(contact, depth, v[a] * x + v[a + 1] * y + v[a + 2] * z, dt);
        for (let c = 0; c < 3; c++) f[a + c] += force * normal[c];
        this._prepare(contact, 1);
        return force;
    }

    /**
     * Con cuánta fuerza se empujan, y hasta cuánto puede frenar la fricción.
     * @param {Contact} contact
     * @param {number} depth — cuánto se meten
     * @param {number} opening — velocidad con que se separan
     * @param {number} dt
     */
    _press(contact, depth, opening, dt) {
        const force = Math.max(0, STIFFNESS * depth - DAMPING * opening);
        contact.depth = depth;
        contact.limit = this._rope.friction * force * dt;
        contact.rollLimit = ROLLING * force * ROPE_RADIUS * dt;
        contact.rolled = contact.impulse1 = contact.impulse2 = 0;
        return force;
    }

    /**
     * Elige las dos direcciones tangentes, y calcula cuánto cambia el deslizamiento con un impulso en cada una.
     * @param {Contact} contact — con su normal
     * @param {number} mobility — inversa de la masa de los puntos que se tocan
     */
    _prepare(contact, mobility) {
        const {normal: n, first, second, other, i, j} = contact, spins = this._rope.twists;
        this._surfaceDirection(i, n, contact.alongI, first);
        const length = Math.hypot(first[0], first[1], first[2]) || 1;
        for (let c = 0; c < 3; c++) first[c] /= length;
        second[0] = n[1] * first[2] - n[2] * first[1];
        second[1] = n[2] * first[0] - n[0] * first[2];
        second[2] = n[0] * first[1] - n[1] * first[0];
        contact.spinI = length;
        contact.spinJ1 = contact.spinJ2 = 0;
        if (j >= 0) {
            this._surfaceDirection(j, n, contact.alongJ, other);
            contact.spinJ1 = other[0] * first[0] + other[1] * first[1] + other[2] * first[2];
            contact.spinJ2 = other[0] * second[0] + other[1] * second[1] + other[2] * second[2];
        } else contact.alongJ.fill(0);
        const {spinI, spinJ1, spinJ2} = contact, h = spins ? ROPE_RADIUS * ROPE_RADIUS / SPIN_INERTIA : 0;
        const k11 = mobility + h * (spinI * spinI + spinJ1 * spinJ1), k22 = mobility + h * spinJ2 * spinJ2;
        const k12 = h * spinJ1 * spinJ2, det = k11 * k22 - k12 * k12;
        contact.inv11 = k22 / det;
        contact.inv22 = k11 / det;
        contact.inv12 = -k12 / det;
    }

    /**
     * Tangente del lado × normal: hacia dónde va la superficie cuando el lado gira.
     * @param {number} edge
     * @param {number[]} n — normal
     * @param {number[]} along — recibe la dirección del lado
     * @param {number[]} out
     */
    _surfaceDirection(edge, n, along, out) {
        const p = this._rope.positions, a = 3 * edge;
        const x = p[a + 3] - p[a], y = p[a + 4] - p[a + 1], z = p[a + 5] - p[a + 2], length = Math.hypot(x, y, z);
        along[0] = x / length;
        along[1] = y / length;
        along[2] = z / length;
        out[0] = (y * n[2] - z * n[1]) / length;
        out[1] = (z * n[0] - x * n[2]) / length;
        out[2] = (x * n[1] - y * n[0]) / length;
    }

    /** @param {Contact} contact */
    _rubOne(contact) {
        if (contact.limit === 0) return;
        const {velocities: v, spins: w, twists} = this._rope;
        const {a, b, s, t, i, j, first, second, spinI, spinJ1, spinJ2} = contact;
        let slip1 = 0, slip2 = 0;
        for (let c = 0; c < 3; c++) {
            const speed = b < 0 ? v[a + c]
                : (1 - s) * v[a + c] + s * v[a + 3 + c] - (1 - t) * v[b + c] - t * v[b + 3 + c];
            slip1 += speed * first[c];
            slip2 += speed * second[c];
        }
        if (twists) {
            slip1 -= ROPE_RADIUS * w[i] * spinI;
            if (j >= 0) {
                slip1 -= ROPE_RADIUS * w[j] * spinJ1;
                slip2 -= ROPE_RADIUS * w[j] * spinJ2;
            }
        }
        let total1 = contact.impulse1 - contact.inv11 * slip1 - contact.inv12 * slip2;
        let total2 = contact.impulse2 - contact.inv12 * slip1 - contact.inv22 * slip2;
        if (SLACK * (total1 * total1 + total2 * total2) > contact.limit * contact.limit) {
            const size = Math.hypot(total1, total2);
            if (size > contact.limit) {
                total1 *= contact.limit / size;
                total2 *= contact.limit / size;
            }
        }
        const given1 = total1 - contact.impulse1, given2 = total2 - contact.impulse2;
        contact.impulse1 = total1;
        contact.impulse2 = total2;
        for (let c = 0; c < 3; c++) {
            const change = given1 * first[c] + given2 * second[c];
            v[a + c] += (1 - s) * change;
            if (b < 0) continue;
            v[a + 3 + c] += s * change;
            v[b + c] -= (1 - t) * change;
            v[b + 3 + c] -= t * change;
        }
        if (!twists) return;
        w[i] -= ROPE_RADIUS * given1 * spinI / SPIN_INERTIA;
        if (j >= 0) w[j] -= ROPE_RADIUS * (given1 * spinJ1 + given2 * spinJ2) / SPIN_INERTIA;
        this._slowRolling(contact);
    }

    /** Frena el giro de un lado respecto del otro, o del poste. @param {Contact} contact */
    _slowRolling(contact) {
        const {spins: w} = this._rope, {i, j, alongI, alongJ} = contact;
        const ax = alongI[0], ay = alongI[1], az = alongI[2], bx = alongJ[0], by = alongJ[1], bz = alongJ[2];
        const wi = w[i], wj = j >= 0 ? w[j] : 0, x = wi * ax - wj * bx, y = wi * ay - wj * by, z = wi * az - wj * bz;
        const speed = Math.hypot(x, y, z);
        if (speed < SLOWEST_ROLL) return;
        const onI = (ax * x + ay * y + az * z) / speed, onJ = (bx * x + by * y + bz * z) / speed;
        const stop = speed * SPIN_INERTIA / (onI * onI + onJ * onJ || 1);
        const impulse = Math.min(stop, contact.rollLimit - contact.rolled);
        contact.rolled += impulse;
        w[i] -= impulse * onI / SPIN_INERTIA;
        if (j >= 0) w[j] += impulse * onJ / SPIN_INERTIA;
    }
}
