/**
 * crossings.js — Cruces de un nudo visto desde una dirección.
 */

import {axisVector, cross, unit} from '../geometry/vectors.js';

/**
 * @typedef {Object} Crossing
 * @property {number} over — posición sobre la curva de arriba: vértice + fracción del lado
 * @property {number} under — ídem, la de abajo
 * @property {number} overComponent
 * @property {number} underComponent
 * @property {1|-1} sign — +1 si es derecho
 */

/** La vista de frente: en ella están los dibujos a mano y los diagramas de la enciclopedia. */
export const FRONT = Object.freeze([0, 0, 1]);

/** Direcciones de vista candidatas, sin simetría con los nudos del catálogo. */
const DIRECTIONS = [
    [0.0131, 0.0273, 1], [1, 0.0313, 0.0177], [0.0219, 1, 0.0347],
    [0.613, 0.571, 0.547], [-0.587, 0.631, 0.507], [0.523, -0.617, 0.589], [0.557, 0.601, -0.573],
];

/** Holgura de las cajas, para que el redondeo no descarte un cruce justo en el borde. */
const SLACK = 1e-9;
/** Celdas de la grilla por cada lado del nudo, como mucho, si el dibujo es cuadrado. */
const CELLS_PER_SIDE = 4;
/** Holgura de las cajas para que la lista de lados cercanos sirva varios cuadros, en lados. */
const MARGIN = 0.25;

/**
 * Dos vectores unitarios que con `direction` forman una base ortonormal derecha.
 * @param {number[]} direction — hacia el observador; no hace falta que sea unitaria
 */
export function viewBasis(direction) {
    const z = unit(direction);
    // El eje menos alineado con z, para que el producto no se anule
    const axis = z.map(Math.abs).indexOf(Math.min(...z.map(Math.abs)));
    const right = unit(cross(axisVector(axis), z));
    return {right, up: cross(z, right), toward: z};
}

/**
 * @param {import('../knots/knot.js').Knot} knot
 * @param {number[]} direction — hacia el observador
 * @param {Int32Array} [pairs] — los únicos lados que mirar, de nearbySides() o NearbySides; si falta, todos
 * @returns {Crossing[]} en el orden de los lados
 */
export function findCrossings(knot, direction, pairs) {
    const {next, componentOf} = knot, view = project(knot, viewBasis(direction)), {x, y, z} = view;
    const crossings = [], nearby = pairs ?? touchingBoxes(knot, [view]);
    for (let k = 0; k < nearby.length; k += 2) {
        const i = nearby[k], j = nearby[k + 1], i2 = next[i], j2 = next[j];
        const ux = x[i2] - x[i], uy = y[i2] - y[i], vx = x[j2] - x[j], vy = y[j2] - y[j];
        const det = ux * vy - uy * vx;
        if (det === 0) continue;
        const wx = x[j] - x[i], wy = y[j] - y[i];
        const s = (wx * vy - wy * vx) / det, t = (wx * uy - wy * ux) / det;
        if (s < 0 || s >= 1 || t < 0 || t >= 1) continue;
        const iOver = z[i] + s * (z[i2] - z[i]) > z[j] + t * (z[j2] - z[j]);
        crossings.push({
            over: iOver ? i + s : j + t,
            under: iOver ? j + t : i + s,
            overComponent: componentOf[iOver ? i : j],
            underComponent: componentOf[iOver ? j : i],
            // det es la componente hacia el observador de (lado i) × (lado j)
            sign: (det > 0) === iOver ? 1 : -1,
        });
    }
    return crossings;
}

/**
 * Los lados que pueden cruzarse mientras cada vértice va en línea recta de un lugar a otro: son pocos, y mirar solo
 * esos da los mismos cruces en cualquier momento del camino.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {Float64Array} from — xyz de cada vértice al comienzo
 * @param {Float64Array} to — ídem, al final
 * @param {number[]} direction — hacia el observador
 * @returns {Int32Array} de a dos, para findCrossings()
 */
export function nearbySides(knot, from, to, direction) {
    const basis = viewBasis(direction);
    return touchingBoxes(knot, [from, to].map((positions) => project({...knot, positions}, basis)));
}

/**
 * Los lados que pueden cruzarse en una vista, cuadro a cuadro. Buscarlos es lo que más tarda: se los busca con una
 * holgura, y la lista sirve hasta que algún vértice se mueve lo suficiente como para gastarla. Si eso pasa de un cuadro
 * al otro, como con las ondas, la holgura solo la haría más larga: se busca sin ella hasta que la cuerda se calme.
 */
export class NearbySides {
    /** @param {number[]} direction — hacia el observador, o al revés: los lados son los mismos */
    constructor(direction) {
        this._basis = viewBasis(direction);
        this._knot = null;
        /** Los vértices cuando se armó la lista. */
        this._from = new Float64Array(0);
        this._pairs = new Int32Array(0);
        /** Cuántas veces se pidió la lista, y si tiene holgura. */
        this._uses = 0;
        this._isLoose = false;
    }

    /**
     * @param {import('../knots/knot.js').Knot} knot
     * @returns {Int32Array} de a dos, para findCrossings()
     */
    of(knot) {
        const isNew = knot !== this._knot;
        // Dos lados que se acercan gastan la holgura entre los dos
        const isSpent = isNew || isFartherThan(MARGIN / 2, knot.positions, this._from);
        if (isSpent || !this._isLoose) {
            this._isLoose = isNew || !isSpent || this._uses > 1;
            this._uses = 0;
            this._knot = knot;
            this._from = Float64Array.from(knot.positions);
            this._pairs = touchingBoxes(knot, [project(knot, this._basis)], this._isLoose ? MARGIN : SLACK);
        }
        this._uses++;
        return this._pairs;
    }
}

/**
 * Si algún vértice se alejó más que `distance`.
 * @param {number} distance
 * @param {Float64Array} p — xyz de cada uno
 * @param {Float64Array} from — ídem, donde estaban
 */
function isFartherThan(distance, p, from) {
    const limit = distance * distance;
    for (let o = 0; o < p.length; o += 3) {
        const x = p[o] - from[o], y = p[o + 1] - from[o + 1], z = p[o + 2] - from[o + 2];
        // Dicho así, un vértice sin lugar (NaN) también cuenta
        if (!(x * x + y * y + z * z <= limit)) return true;
    }
    return false;
}

/**
 * La vista con menos cruces entre las candidatas: para calcular invariantes, que no dependen de ella.
 * @param {import('../knots/knot.js').Knot} knot
 * @returns {{direction: number[], crossings: Crossing[]}}
 */
export const simplestView = (knot) => viewsOf(knot)[0];

/**
 * Ídem, una dirección por vez: con muchos cruces, todas juntas se notan en el cuadro. La cuerda no tiene que cambiar.
 * @param {import('../knots/knot.js').Knot} knot
 * @returns {Generator<undefined, {direction: number[], crossings: Crossing[]}>}
 */
export function* gradualSimplestView(knot) {
    let best = null;
    for (const direction of DIRECTIONS) {
        if (best) yield;
        const crossings = findCrossings(knot, direction);
        if (!best || crossings.length < best.crossings.length) best = {direction, crossings};
    }
    return best;
}

/**
 * Las vistas candidatas, de la que tiene menos cruces a la que tiene más.
 * @param {import('../knots/knot.js').Knot} knot
 * @returns {{direction: number[], crossings: Crossing[]}[]}
 */
export function viewsOf(knot) {
    return DIRECTIONS.map((direction) => ({direction, crossings: findCrossings(knot, direction)}))
        .sort((a, b) => a.crossings.length - b.crossings.length);
}

/**
 * Número de enlace entre dos componentes: media suma de los signos de sus cruces.
 * @param {Crossing[]} crossings — de una misma vista
 * @param {number} a — una componente
 * @param {number} b — la otra
 */
export function linkingNumber(crossings, a, b) {
    let sum = 0;
    for (const {overComponent: o, underComponent: u, sign} of crossings) {
        if ((o === a && u === b) || (o === b && u === a)) sum += sign;
    }
    return sum / 2;
}

/**
 * Los de todos los pares de componentes: 0 con 1, 0 con 2, 1 con 2…
 * @param {Crossing[]} crossings — de una misma vista
 * @param {number} componentCount
 */
export function linkingNumbers(crossings, componentCount) {
    const numbers = [];
    for (let a = 0; a < componentCount; a++) {
        for (let b = a + 1; b < componentCount; b++) numbers.push(linkingNumber(crossings, a, b));
    }
    return numbers;
}

/**
 * Cruces cuyo signo se muestra: en un enlace, solo los de cuerdas distintas. La suma de esos es el doble
 * del número de enlace; la de un nudo depende del diagrama.
 * @param {Crossing[]} crossings
 * @param {number} componentCount
 * @returns {{crossings: Crossing[], sum: number}}
 */
export function signedCrossings(crossings, componentCount) {
    const shown = crossings.filter((c) => componentCount === 1 || c.overComponent !== c.underComponent);
    return {crossings: shown, sum: shown.reduce((sum, {sign}) => sum + sign, 0)};
}

/**
 * Coordenadas de cada vértice en la base de la vista; `z` crece hacia el observador.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {ReturnType<typeof viewBasis>} basis
 */
function project({positions: p, vertexCount: n}, {right, up, toward}) {
    const along = ([ax, ay, az]) => {
        const values = new Float64Array(n);
        for (let i = 0; i < n; i++) values[i] = p[3 * i] * ax + p[3 * i + 1] * ay + p[3 * i + 2] * az;
        return values;
    };
    return {x: along(right), y: along(up), z: along(toward)};
}

/**
 * Pares de lados, no vecinos, cuyas cajas en el plano se tocan. Reparte los lados en una grilla: como ninguno es más
 * grande que una celda, cada uno se compara solo con los de la suya y los de las ocho de alrededor.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {{x: Float64Array, y: Float64Array}[]} views — de project(): la caja de un lado abarca su lugar en todas
 * @param {number} [slack] — a qué distancia se las da por tocadas
 * @returns {Int32Array} de a dos, i < j, en orden
 */
function touchingBoxes({vertexCount: n, next}, views, slack = SLACK) {
    const [left, bottom] = [0, 1].map(() => new Float64Array(n).fill(Infinity));
    const [right, top] = [0, 1].map(() => new Float64Array(n).fill(-Infinity));
    for (const {x, y} of views) {
        for (let i = 0; i < n; i++) {
            const j = next[i];
            left[i] = Math.min(left[i], x[i], x[j]);
            right[i] = Math.max(right[i], x[i], x[j]);
            bottom[i] = Math.min(bottom[i], y[i], y[j]);
            top[i] = Math.max(top[i], y[i], y[j]);
        }
    }
    const {cells, columns, stride} = gridOf(left, bottom, right, top, slack), found = [];
    // Los de cada celda, encadenados: el último que entró, y de cada lado, el que había entrado antes
    const latest = new Int32Array(stride * columns).fill(-1), earlier = new Int32Array(n);
    for (let j = 0; j < n; j++) {
        const cell = cells[j], after = next[j];
        const start = left[j] - slack, end = right[j] + slack, low = bottom[j] - slack, high = top[j] + slack;
        for (let row = cell - stride; row <= cell + stride; row += stride) {
            for (let near = row - 1; near <= row + 1; near++) {
                for (let i = latest[near]; i >= 0; i = earlier[i]) {
                    if (left[i] > end || right[i] < start || bottom[i] > high || top[i] < low) continue;
                    if (i !== after && j !== next[i]) found.push(i * n + j);
                }
            }
        }
        earlier[j] = latest[cell];
        latest[cell] = j;
    }
    const pairs = new Int32Array(2 * found.length);
    Float64Array.from(found).sort().forEach((pair, k) => {
        pairs[2 * k] = Math.floor(pair / n);
        pairs[2 * k + 1] = pair % n;
    });
    return pairs;
}

/**
 * La grilla para comparar cajas: en qué celda empieza cada una. Alrededor queda una fila de celdas vacías, para que
 * todas tengan ocho vecinas.
 * @param {Float64Array} left
 * @param {Float64Array} bottom
 * @param {Float64Array} right
 * @param {Float64Array} top
 * @param {number} slack — de touchingBoxes()
 * @returns {{cells: Int32Array, columns: number, stride: number}} `stride`: de una celda a la misma de la columna
 *   siguiente
 */
function gridOf(left, bottom, right, top, slack) {
    const n = left.length;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, size = 0;
    for (let i = 0; i < n; i++) {
        minX = Math.min(minX, left[i]);
        maxX = Math.max(maxX, left[i]);
        minY = Math.min(minY, bottom[i]);
        maxY = Math.max(maxY, bottom[i]);
        size = Math.max(size, right[i] - left[i], top[i] - bottom[i]);
    }
    // Con lados muy cortos para lo que mide el dibujo, casi todas las celdas quedarían vacías
    size = Math.max(size + 2 * slack, Math.max(maxX - minX, maxY - minY) / Math.sqrt(CELLS_PER_SIDE * n));
    const columns = Math.floor((maxX - minX) / size) + 3, stride = Math.floor((maxY - minY) / size) + 3;
    const cells = new Int32Array(n);
    for (let i = 0; i < n; i++) {
        cells[i] = (Math.floor((left[i] - minX) / size) + 1) * stride + Math.floor((bottom[i] - minY) / size) + 1;
    }
    return {cells, columns, stride};
}
