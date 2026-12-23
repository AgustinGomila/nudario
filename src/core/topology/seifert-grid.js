/**
 * seifert-grid.js — La grilla sobre la que se recorre la superficie de Seifert: cubos partidos en tetraedros.
 *
 * Nodos y cubos se nombran con un solo entero, sin guardarlos: la grilla no tiene bordes a la vista.
 */

/** Corre la grilla, para que no coincida con nudos simétricos. */
const SHIFT = Object.freeze([0.137, 0.211, 0.309]);
/** Índices de la grilla: −512..511 por eje. */
const SPAN = 1024, HALF = SPAN / 2;
const STRIDE = Object.freeze([1, SPAN, SPAN * SPAN]);

/** Esquinas de un cubo, como suma de bits x=1, y=2, z=4. */
export const CORNERS = Object.freeze([0, 1, 2, 3, 4, 5, 6, 7]);

/**
 * Los seis tetraedros de un cubo, todos con la diagonal 0–7. Cada esquina es una suma de bits x=1, y=2, z=4,
 * y cada tetraedro va de 0 a 7 sumando un bit por vez: por eso cubos vecinos coinciden en la cara común.
 */
const TETRAHEDRA = [[0, 1, 3, 7], [0, 1, 5, 7], [0, 2, 3, 7], [0, 2, 6, 7], [0, 4, 5, 7], [0, 4, 6, 7]];
/** Por tetraedro y por signos de sus esquinas: los lados que cruzan, en orden y mirados desde el lado de salida. */
const CYCLES = TETRAHEDRA.map((corners) => Array.from({length: 16}, (_, mask) => crossedCycle(corners, mask)));

/** Los tetraedros con sus ciclos. */
export const CELL_PARTS = Object.freeze(TETRAHEDRA.map((tetrahedron, t) => ({tetrahedron, cycles: CYCLES[t]})));

/**
 * El nodo o cubo corrido a una esquina: `corner` en bits x, y, z.
 * @param {number} node
 * @param {number} corner
 */
export function shifted(node, corner) {
    return node + (corner & 1) + (corner & 2 ? STRIDE[1] : 0) + (corner & 4 ? STRIDE[2] : 0);
}

/**
 * Lugar de un nodo de la grilla.
 * @param {number} node
 * @param {number} cell — lado de cada cubo
 */
export function nodePoint(node, cell) {
    return [
        (node % SPAN - HALF + SHIFT[0]) * cell,
        (Math.floor(node / SPAN) % SPAN - HALF + SHIFT[1]) * cell,
        (Math.floor(node / STRIDE[2]) - HALF + SHIFT[2]) * cell,
    ];
}

/**
 * El cubo que contiene un punto.
 * @param {Float64Array} p — xyz de cada punto
 * @param {number} i — dónde empieza el punto en `p`
 * @param {number} cell — lado de cada cubo
 */
export function cubeAt(p, i, cell) {
    return STRIDE.reduce((sum, stride, c) => sum + stride * (Math.floor(p[i + c] / cell - SHIFT[c]) + HALF), 0);
}

/** Hacia qué cubos vecinos hay que seguir por cada lado, según sus dos esquinas. */
const SHARED_SIDES = CORNERS.map((from) => CORNERS.map((to) => STRIDE.flatMap((stride, axis) => {
    const bit = 1 << axis;
    return (from & bit) === (to & bit) ? [from & bit ? stride : -stride] : [];
})));

/**
 * Hacia qué cubos vecinos hay que seguir si la superficie corta este lado.
 * @param {number} from — esquina del cubo, en bits x, y, z
 * @param {number} to — la otra punta del lado
 */
export const sharedSides = (from, to) => SHARED_SIDES[from][to];

/**
 * Lados de un tetraedro que unen esquinas de distinto signo, en ronda; `face`: la cara hacia el siguiente.
 * @param {number[]} corners — las cuatro del tetraedro, en bits x, y, z
 * @param {number} mask — un bit por esquina: si su signo es positivo
 */
function crossedCycle(corners, mask) {
    const plus = corners.filter((_, k) => mask >> k & 1), minus = corners.filter((_, k) => !(mask >> k & 1));
    if (plus.length === 0 || minus.length === 0) return [];
    let pairs;
    if (plus.length === 2) {
        pairs = [[plus[0], minus[0]], [plus[0], minus[1]], [plus[1], minus[1]], [plus[1], minus[0]]];
    } else {
        pairs = plus.length === 1 ? minus.map((m) => [plus[0], m]) : plus.map((p) => [p, minus[0]]);
    }
    // ω/2 crece al pasar por el nivel, de seno positivo a negativo: la normal va de plus a minus
    const point = (corner) => [corner & 1, corner >> 1 & 1, corner >> 2 & 1];
    const [a, b, c] = pairs.map(([p, m]) => point(p).map((v, k) => (v + point(m)[k]) / 2));
    const u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
    const out = point(minus[0]).map((v, k) => v - point(plus[0])[k]);
    const side = [0, 1, 2].reduce((sum, k) => sum
        + out[k] * (u[(k + 1) % 3] * w[(k + 2) % 3] - u[(k + 2) % 3] * w[(k + 1) % 3]), 0);
    if (side < 0) pairs.reverse();
    const sorted = (list) => [...new Set(list)].sort((p, q) => p - q);
    return pairs.map((ends, k) => {
        const [from, to] = sorted(ends);
        return {from, to, face: sorted([...ends, ...pairs[(k + 1) % pairs.length]])};
    });
}
