/**
 * practical-knots.js — Los nudos que se atan en una cuerda de verdad: su forma inicial, floja, y de dónde se tira.
 *
 * El poste está sobre el eje z.
 */

import {DEGREE} from '../geometry/rotation.js';
import {ROPE_RADIUS} from './contacts.js';

/** @enum {string} */
export const PracticalKnot = Object.freeze({
    REEF: 'llano', GRANNY: 'abuela', CLOVE: 'ballestrinque', TURNS: 'vueltas', NOOSE: 'corredizo', OVERHAND: 'simple',
});

const D = 2 * ROPE_RADIUS;
export const POST_RADIUS = 4;
/** Radio al que va el centro de la cuerda, con algo de lugar. */
const AROUND_POST = POST_RADIUS + ROPE_RADIUS + 0.1;
/** Largo de la parte cargada y de la cola. */
const FIRM = 14, TAIL = 14, BEND_FIRM = 22;
/** Puntos por tramo al suavizar la curva, y largo de los pedazos en que se parte una recta. */
const SAMPLES = 40, STRAIGHT_PIECE = 3;
const TURN = 2 * Math.PI;

/**
 * Un nudo listo para probar.
 * @typedef {Object} PracticalSetup
 * @property {number[][][]} strands — los vértices de cada cuerda, a distancia 1
 * @property {(number[]|null)[]} loads — por punta, hacia dónde tira la carga; null si no lleva
 * @property {(number[]|null)[]} tails — ídem, hacia dónde tira la mano que sostiene la cola
 * @property {number} post — radio del poste; 0: no hay
 * @property {boolean} twists — si hace falta la torsión: ver docs/architecture.md
 */

/** Por PracticalKnot. @type {Readonly<Record<string, () => PracticalSetup>>} */
const BUILDERS = Object.freeze({
    [PracticalKnot.REEF]: () => bend(false),
    [PracticalKnot.GRANNY]: () => bend(true),
    [PracticalKnot.CLOVE]: cloveHitch,
    [PracticalKnot.TURNS]: () => turns(2 * TURN),
    [PracticalKnot.NOOSE]: noose,
    [PracticalKnot.OVERHAND]: overhand,
});

/** @param {string} id — PracticalKnot @returns {PracticalSetup} */
export const buildPractical = (id) => BUILDERS[id]();

/**
 * Curva suave (Catmull–Rom) por los puntos, con vértices a distancia 1.
 * @param {number[][]} points
 */
function resampleOpen(points) {
    const fine = [], q = [points[0], ...points, points.at(-1)];
    for (let i = 1; i + 2 < q.length; i++) {
        for (let k = 0; k < SAMPLES; k++) {
            const t = k / SAMPLES;
            fine.push([0, 1, 2].map((c) => {
                const [a, b, d, e] = [q[i - 1][c], q[i][c], q[i + 1][c], q[i + 2][c]];
                return b + t / 2 * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * b - a - 3 * d + e)));
            }));
        }
    }
    const result = [fine[0]];
    for (const point of fine) {
        const gap = () => Math.hypot(...point.map((v, c) => v - result.at(-1)[c]));
        for (let length = gap(); length >= 1; length = gap()) {
            result.push(result.at(-1).map((v, c) => v + (point[c] - v) / length));
        }
    }
    return result;
}

/**
 * Puntos sobre una recta, sin el inicial.
 * @param {number[]} from
 * @param {number[]} direction — unitaria
 * @param {number} length
 */
function straight(from, direction, length) {
    const count = Math.ceil(length / STRAIGHT_PIECE);
    return Array.from({length: count}, (_, k) => from.map((v, c) => v + direction[c] * length * (k + 1) / count));
}

/**
 * Le agrega a un nudo hecho las dos partes rectas.
 * @param {number[][]} points
 * @param {number[]} loadWay — hacia dónde sale la primera
 * @param {number[]} tailWay — ídem, la última
 * @param {number} firm — largo de la primera
 */
const withEnds = (points, loadWay, tailWay, firm) => resampleOpen([
    ...straight(points[0], loadWay, firm).reverse(), ...points, ...straight(points.at(-1), tailWay, TAIL)]);

/** Vueltas alrededor del poste, sin nada que las trabe. @param {number} angle — radianes @returns {PracticalSetup} */
function turns(angle) {
    const count = Math.ceil(angle / 0.25), height = 1.35 * D * angle / TURN;
    const points = Array.from({length: count + 1}, (_, k) => {
        const a = angle * k / count;
        return [AROUND_POST * Math.cos(a), AROUND_POST * Math.sin(a), height * (k / count - 0.5)];
    });
    const load = [0, -1, 0], tail = [-Math.sin(angle), Math.cos(angle), 0];
    return {
        strands: [withEnds(points, load, tail, FIRM)], loads: [load, null], tails: [null, tail], post: POST_RADIUS,
        twists: false,
    };
}

/**
 * Ballestrinque alrededor de un eje: dos vueltas, y en el frente la diagonal pasa por arriba de las dos puntas.
 * @param {number} radius — hasta el centro de la cuerda
 * @param {number} half — radianes: la mitad de lo que ocupa el frente
 * @returns {number[][]} ángulo, radio y altura de cada punto
 */
function cloveAround(radius, half) {
    const height = 1.6 * D, inner = 0.55 * D, points = [];
    const piece = (from, to, low, high, over) => {
        const count = Math.ceil((to - from) / 0.2);
        for (let k = 0; k < count; k++) {
            const u = k / count, lift = over ? 1.25 * D * Math.sin(Math.PI * u) ** 0.7 : 0;
            points.push([from + u * (to - from), radius + lift, low + u * u * (3 - 2 * u) * (high - low)]);
        }
    };
    piece(-half, half, -inner, -inner, false);
    piece(half, TURN - half, -inner, -height, false);
    piece(TURN - half, TURN + half, -height, height, true);
    piece(TURN + half, 2 * TURN - half, height, inner, false);
    piece(2 * TURN - half, 2 * TURN + half, inner, inner, false);
    points.push([2 * TURN + half, radius, inner]);
    return points;
}

/** @returns {PracticalSetup} */
function cloveHitch() {
    const half = 0.95, sin = Math.sin(half), cos = Math.cos(half);
    const points = cloveAround(AROUND_POST + 0.1, half).map(([a, r, z]) => [r * Math.cos(a), r * Math.sin(a), z]);
    const load = [-sin, -cos, 0], tail = [-sin, cos, 0];
    return {
        strands: [withEnds(points, load, tail, FIRM)], loads: [load, null], tails: [null, tail], post: POST_RADIUS,
        twists: false,
    };
}

/**
 * Lazo corredizo: rodea el poste, y la punta se ata con un nudo simple alrededor de la cuerda firme, que corre por
 * adentro.
 * @returns {PracticalSetup}
 */
function noose() {
    const wide = 1.6 * AROUND_POST, inner = 0.85 * D, outer = 2.1 * D, near = -20, far = -28, firmX = -46;
    // Por dentro del nudo pasan tres partes, repartidas en un triángulo: la firme, la que llega del lazo, y la cola
    const [firm, arriving, tail] = [90, 210, 330].map((angle) => angle * DEGREE), axis = wide - inner;
    const at = (x, radius, angle) => [x, axis + radius * Math.sin(angle), radius * Math.cos(angle)];
    const around = Array.from({length: 13}, (_, k) => {
        const angle = Math.PI / 2 - Math.PI * k / 12;
        return [wide * Math.cos(angle), wide * Math.sin(angle), 0];
    });
    const count = 16, sweep = tail - arriving + TURN;
    const coil = Array.from({length: count + 1}, (_, k) => (
        at(far + (near - far - D) * k / count, outer, arriving + sweep * k / count)));
    return {
        strands: [resampleOpen([
            at(firmX, inner, firm), at(far, inner, firm), at(near, inner, firm), [near / 2, wide, 0], ...around,
            [-6, -wide, 0], [-11, -wide + 2, 0], at(near + 2, inner, arriving), at(far + 1, inner, arriving), ...coil,
            at(near - 1, inner + 0.6, tail), at(near - 4, inner, tail), at(far, inner, tail),
            at(far - TAIL, inner, tail)])],
        loads: [[-1, 0, 0], null], tails: [null, [-1, 0, 0]], post: POST_RADIUS, twists: false,
    };
}

/** El nudo simple en medio de una cuerda, según el trébol abierto de Shastri. @returns {PracticalSetup} */
function overhand() {
    const points = [];
    for (let t = -2.12; t <= 2.121; t += 0.08) {
        points.push([3.6 * (t ** 3 - 3 * t), 3.6 * (t ** 4 - 4 * t * t), 0.9 * (t ** 5 - 10 * t)]);
    }
    const [x, y, z] = points.at(-1), end = [[x + 6, y + 6, 0.6 * z], [x + 13, y + 7, 0], [x + 20, y + 7, 0]];
    const strand = resampleOpen([...end.map(([a, b, c]) => [-a, b, -c]).reverse(), ...points, ...end]);
    return {strands: [strand], loads: [[-1, 0, 0], [1, 0, 0]], tails: [null, null], post: 0, twists: false};
}

/**
 * Dos cuerdas unidas por dos medios nudos, uno sobre otro: el llano, o el de la abuela.
 * @param {boolean} same — si los dos giran para el mismo lado
 * @returns {PracticalSetup}
 */
function bend(same) {
    const radius = 0.56 * D, half = 6.5, height = 1.9 * D, count = 18;
    /**
     * Un medio nudo: una vuelta y media sobre un eje horizontal.
     * @param {number} y
     * @param {number} spin — 1 o −1
     * @param {number} from — x donde empieza
     */
    const halfKnot = (y, spin, from) => Array.from({length: count + 1}, (_, k) => {
        const a = Math.PI * (1 + 3 * k / count);
        return [from * (1 - 2 * k / count), y + radius * Math.cos(a), spin * radius * Math.sin(a)];
    });
    const strands = [1, -1].map((side) => {
        const turn = side * (half + 3.4), away = [-side, 0, 0];
        return withEnds([
            ...halfKnot(-height, side, -side * half), [turn, -height * 0.45, 0], [turn, height * 0.45, 0],
            ...halfKnot(height, same ? -side : side, side * half),
        ], away, away, BEND_FIRM);
    });
    return {
        strands, loads: [[-1, 0, 0], null, [1, 0, 0], null], tails: [null, [-1, 0, 0], null, [1, 0, 0]],
        post: 0, twists: true,
    };
}
