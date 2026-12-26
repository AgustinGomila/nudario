/** average-crossings.js — Cuántos cruces se ven, en promedio, mirando la cuerda desde todas las direcciones. */

/** Por debajo de este largo un producto vectorial es ruido: los lados son paralelos o están alineados. */
const TINY = 1e-12;
/** Con una tangente menor que esta, los cuatro términos de la serie del arco dan todos los decimales que hay. */
const SMALL_TANGENT = 0.02;

/**
 * Dos lados se cruzan a la vista desde las direcciones que llenan una zona de la esfera, y desde las opuestas. El
 * promedio es la suma de esas zonas sobre todos los pares de lados: da exacto, sin probar direcciones.
 * @param {import('../knots/knot.js').Knot} knot
 */
export function averageCrossings(knot) {
    return seenAreas(knot, 0, knot.vertexCount).total / (2 * Math.PI);
}

/**
 * Suma, sobre todos los pares de lados de un tramo, el área en la esfera de las direcciones que van de un punto de uno
 * a un punto del otro. Para los lados ab y cd es un cuadrilátero con un vértice por cada par de puntas.
 *
 * Se parte en dos triángulos, ac–bd–ad y ac–bc–bd, cada uno con el ángulo sólido de Van Oosterom y Strackee:
 * tan(área / 2) = volumen / base. El volumen es el mismo en los dos, el del tetraedro abcd, y los dos ángulos se suman
 * antes de calcular el arco. Con 600 vértices son casi doscientos mil pares por muestra: por eso está todo a la vista,
 * y lo que se sabe de la punta d se aprovecha en el lado siguiente, donde es la c.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {number} from — primer vértice: donde empieza una curva
 * @param {number} to — el que sigue al último: donde termina otra
 * @returns {{total: number, signed: number}} en `signed`, cada área lleva el signo del cruce que se ve desde ahí
 */
export function seenAreas({positions, next}, from, to) {
    const sums = [0, 0];
    for (let i = from; i < to; i++) addAreas(positions, next, i, i + 1, to, sums);
    return {total: sums[0], signed: sums[1]};
}

/**
 * Las de un lado con los de un tramo.
 * @param {Float64Array} p — xyz de cada vértice
 * @param {Int32Array} next — el siguiente de cada uno
 * @param {number} i — el lado
 * @param {number} from — primer lado del tramo
 * @param {number} to — el que sigue al último
 * @param {number[]} sums — donde se suman: el total, y con signo
 */
function addAreas(p, next, i, from, to, sums) {
    let total = 0, signed = 0;
    const a = 3 * i, b = 3 * next[i];
    const ax = p[a], ay = p[a + 1], az = p[a + 2], bx = p[b], by = p[b + 1], bz = p[b + 2];
    // Los de la punta c, que se renuevan en cada lado
    let acx = 0, acy = 0, acz = 0, bcx = 0, bcy = 0, bcz = 0, ac = 0, bc = 0, last = -1;
    for (let j = from; j < to; j++) {
        if (last !== j) {
            const c = 3 * j;
            acx = p[c] - ax;
            acy = p[c + 1] - ay;
            acz = p[c + 2] - az;
            bcx = p[c] - bx;
            bcy = p[c + 1] - by;
            bcz = p[c + 2] - bz;
            ac = Math.sqrt(acx * acx + acy * acy + acz * acz);
            bc = Math.sqrt(bcx * bcx + bcy * bcy + bcz * bcz);
        }
        last = next[j];
        const d = 3 * last;
        const adx = p[d] - ax, ady = p[d + 1] - ay, adz = p[d + 2] - az;
        const bdx = p[d] - bx, bdy = p[d + 1] - by, bdz = p[d + 2] - bz;
        const ad = Math.sqrt(adx * adx + ady * ady + adz * adz), bd = Math.sqrt(bdx * bdx + bdy * bdy + bdz * bdz);
        const volume = acx * (bdy * adz - bdz * ady) + acy * (bdz * adx - bdx * adz)
            + acz * (bdx * ady - bdy * adx);
        // Dos lados seguidos se tocan en un vértice: no se cruzan desde ningún lado
        if (Math.abs(volume) >= TINY && next[i] !== j && last !== i) {
            // Lo que tienen en común las dos bases
            const shared = ac * bd + acx * bdx + acy * bdy + acz * bdz;
            const one = shared * ad + (acx * adx + acy * ady + acz * adz) * bd
                + (bdx * adx + bdy * ady + bdz * adz) * ac;
            const two = shared * bc + (acx * bcx + acy * bcy + acz * bcz) * bd
                + (bdx * bcx + bdy * bcy + bdz * bcz) * ac;
            const area = 2 * arc(volume * (one + two), one * two - volume * volume);
            signed += area;
            total += Math.abs(area);
        }
        acx = adx;
        acy = ady;
        acz = adz;
        bcx = bdx;
        bcy = bdy;
        bcz = bdz;
        ac = ad;
        bc = bd;
    }
    sums[0] += total;
    sums[1] += signed;
}

/** La cuenta de toda la cuerda como está al empezar, repartida entre varios cuadros: con muchos vértices es larga. */
export class AreaCount {
    /** @param {import('../knots/knot.js').Knot} knot */
    constructor({positions, next, components}) {
        this._positions = positions.slice();
        this._next = next;
        this._components = components;
        this._total = 0;
        this._signed = components.map(() => 0);
        this._component = 0;
        this._vertex = 0;
    }

    get done() {
        return this._component === this._components.length;
    }

    /**
     * Sigue hasta terminar o hasta que `now()` pase `deadline`; al menos un lado.
     * @param {number} deadline
     * @param {() => number} [now]
     * @returns {boolean} si terminó
     */
    advance(deadline, now = () => performance.now()) {
        const {_positions: p, _next: next} = this;
        while (!this.done) {
            const c = this._component, i = this._vertex, {start, count} = this._components[c], end = start + count;
            const own = [0, 0], others = [0, 0];
            addAreas(p, next, i, i + 1, end, own);
            addAreas(p, next, i, end, next.length, others);
            this._total += own[0] + others[0];
            this._signed[c] += own[1];
            this._vertex++;
            if (this._vertex === end) this._component++;
            if (now() >= deadline) break;
        }
        return this.done;
    }

    /** Como averageCrossings(). */
    get crossings() {
        return this._total / (2 * Math.PI);
    }

    /** Como writhes(). */
    get writhes() {
        return this._signed.map((signed) => signed / (2 * Math.PI));
    }
}

/**
 * Math.atan2, más rápido con ángulos chicos, que son casi todos.
 * @param {number} y
 * @param {number} x
 */
function arc(y, x) {
    if (Math.abs(y) >= SMALL_TANGENT * x) return Math.atan2(y, x);
    const t = y / x, square = t * t;
    return t * (1 - square * (1 / 3 - square * (1 / 5 - square / 7)));
}
