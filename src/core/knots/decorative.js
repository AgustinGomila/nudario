/**
 * decorative.js — Nudos de adorno: la forma con que se los dibuja desde hace siglos, como un dibujo en el plano.
 *
 * Cada uno sale de una fórmula propia. Al soltarlo, la relajación muestra qué nudo hay debajo. Los que tienen puntas
 * incluyen el tramo que las une, que no se muestra hasta soltarlos. Los chinos y el puño de mono son tejidos de varias
 * capas, que no entran en un dibujo: su cuerda se arma directamente en el espacio.
 */

import {closedCurve, closedLength, resampleClosed} from '../geometry/curves.js';
import {celticDrawing, celticId, Layout, plainPattern} from './celtic.js';
import {chineseWeave} from './chinese-weave.js';
import {BOARD, createDrawing, drawingId, liftDrawing, MAX_CROSSINGS, visitsOf} from './drawing.js';
import {gcd} from './generators.js';
import {copperRopes, silverRopes} from './isfahan-medallion.js';
import {Knot} from './knot.js';
import {monkeyFist} from './monkey-fist.js';

/** @enum {string} — value de las opciones de decorative-knots.html */
export const DecorativeKnot = Object.freeze({
    TRIQUETRA: 'triquetra', SOLOMON: 'solomon', ENDLESS: 'endless', VALKNUT: 'valknut', STAFFORD: 'stafford',
    SAVOY: 'savoy', BOWEN: 'bowen', ISFAHAN: 'isfahan', CLOVERLEAF: 'cloverleaf', PAN_CHANG: 'pan-chang',
    TURKS_HEAD: 'turks-head', MONKEYS_FIST: 'monkeys-fist', TRUE_LOVERS: 'true-lovers',
});

/** Una cabeza de turco: cuántas vueltas da, y cuántos picos tiene el borde. Más no se distinguen. */
export const TURKS_HEAD_LIMITS = Object.freeze({leads: Object.freeze([2, 5]), bights: Object.freeze([3, 8])});
/** La esterilla Carrick. */
export const FIRST_TURKS_HEAD = Object.freeze({leads: 3, bights: 4});

/** Radio de la cuerda, en lados: más gruesa que en el simulador, como en los adornos. */
export const DECORATIVE_RADIUS = 1.05;
/** Vértices para un cuadro lleno: cuánto mide BOARD en lados. */
const BOARD_EDGES = 44;
/** Lo mismo para el medallón de Isfahán: tiene muchas hebras juntas, y con 44 se tocarían. */
const DENSE_EDGES = 70;
/** Cuántas veces más alto que en un dibujo a mano pasa una hebra sobre la otra: la cuerda es más gruesa. */
const LIFT_FACTOR = 1.9;
/**
 * Entre los puntos que se guardan, en unidades del cuadro. Si un cruce cae justo en un punto no se lo puede leer, y se
 * prueba con el que sigue.
 */
const SPACINGS = Object.freeze([24, 23, 25, 22, 26, 21]);
/** Puntos por curva antes de repartirlos. */
const SAMPLES = 400;
const CENTER = BOARD / 2, TURN = 2 * Math.PI;
/** Entre las dos puntas de los nudos chinos, a lo largo de la cuerda, en lados. */
const EAR_GAP = 7;
/** Una hebra que pasa por arriba, en `passes`. */
const OVER = 'O';

/** @typedef {import('./drawing.js').PlanePoint} PlanePoint */

/**
 * Trae el dibujo, o la cuerda.
 * @typedef {Object} Decorative
 * @property {string|null} id — el del dibujo, para abrirlo en el simulador; null si tiene demasiados cruces
 * @property {import('./drawing.js').Drawing|null} drawing
 * @property {number} edges — cuánto mide BOARD en lados, si es un dibujo
 * @property {import('../geometry/curves.js').Point[]|null} rope — cerrada y en el espacio, en lados
 * @property {number} shown — la parte de la primera cuerda que se muestra, desde su comienzo: 1, salvo si tiene puntas
 */

/**
 * @param {string} name — DecorativeKnot
 * @param {{leads: number, bights: number}} [turksHead] — solo para la cabeza de turco
 * @returns {Decorative}
 */
export function decorativeKnot(name, turksHead = FIRST_TURKS_HEAD) {
    if (name === DecorativeKnot.ENDLESS) {
        const pattern = plainPattern(Layout.PANEL, 3, 2);
        return {id: celticId(pattern), drawing: celticDrawing(pattern), edges: BOARD_EDGES, rope: null, shown: 1};
    }
    if (ROPES[name]) {
        const {curves: [rope], shown} = ROPES[name]();
        return {id: null, drawing: null, edges: BOARD_EDGES, rope, shown};
    }
    const {curves, crossings, passes = null, shown = 1, edges = BOARD_EDGES} = SHAPES[name](turksHead);
    for (const spacing of SPACINGS) {
        const read = createDrawing(curves.map((curve) => stored(curve, spacing)), null, crossings);
        if (read?.crossings.length !== crossings) continue;
        const drawing = passes ? withPasses(read, passes) : read;
        return {id: crossings > MAX_CROSSINGS ? null : drawingId(drawing), drawing, edges, rope: null, shown};
    }
    throw new Error(`No se pudo leer el dibujo de ${name}`);
}

/**
 * El adorno en 3D, con la cuerda gruesa y el centro de lo que se muestra en el origen.
 * @param {Decorative} decorative
 */
export function raiseDecorative({drawing, edges, rope, shown}) {
    const knot = rope ? Knot.fromCurves([rope], Math.round(closedLength(rope))) : raiseDrawing(drawing, edges);
    if (shown < 1) {
        const visible = knot.positions.subarray(0, 3 * Math.ceil(shown * knot.components[0].count));
        knot.move([0, 1, 2].map((c) => {
            const values = visible.filter((_, i) => i % 3 === c);
            return -(Math.min(...values) + Math.max(...values)) / 2;
        }));
    }
    return knot;
}

/**
 * @param {import('./drawing.js').Drawing} drawing
 * @param {number} edges — cuánto mide BOARD en lados
 */
function raiseDrawing(drawing, edges) {
    const flat = drawing.smooth.map((curve) => curve.map(([x, y]) => [x, y, 0]));
    const vertices = Math.round(edges * flat.reduce((sum, curve) => sum + closedLength(curve), 0) / BOARD);
    return Knot.fromCurves(liftDrawing(drawing, vertices / LIFT_FACTOR), vertices);
}

/**
 * El dibujo de una sola cuerda que no alterna.
 * @param {import('./drawing.js').Drawing} drawing
 * @param {string} passes — en el orden en que se la recorre, una letra por paso: OVER, o cualquier otra
 */
function withPasses(drawing, passes) {
    const visits = visitsOf(drawing.crossings, 0);
    return {
        ...drawing, crossings: drawing.crossings.map((crossing, k) => (
            {...crossing, firstOver: passes[visits.findIndex((visit) => visit.k === k)] === OVER})),
    };
}

/** Los puntos de una curva como se guardan en un dibujo. @param {PlanePoint[]} curve @param {number} spacing */
function stored(curve, spacing) {
    const closed = curve.map(([x, y]) => [x, y, 0]);
    return resampleClosed(closed, Math.round(closedLength(closed) / spacing))
        .map(([x, y]) => [Math.round(x), Math.round(y)]);
}

/** @param {number} radius @param {number} angle — desde la derecha, hacia abajo @returns {PlanePoint} */
const polar = (radius, angle) => [CENTER + radius * Math.cos(angle), CENTER + radius * Math.sin(angle)];

/**
 * Un arco de círculo, sin su última punta.
 * @param {PlanePoint} center
 * @param {number} radius
 * @param {number} from — ángulo
 * @param {number} sweep — cuánto gira
 * @param {number} [count] — cuántos puntos
 * @returns {PlanePoint[]}
 */
const arc = ([x, y], radius, from, sweep, count = SAMPLES / 4) => Array.from({length: count}, (_, k) => [
    x + radius * Math.cos(from + sweep * k / count), y + radius * Math.sin(from + sweep * k / count),
]);

/**
 * Redondea las esquinas: con una cuerda gruesa, una punta se plegaría.
 * @param {PlanePoint[]} curve — cerrada
 * @param {number} reach — hasta dónde se redondea, en unidades del cuadro
 * @returns {PlanePoint[]}
 */
function softened(curve, reach) {
    const closed = curve.map(([x, y]) => [x, y, 0]), total = closedLength(closed);
    const even = resampleClosed(closed, SAMPLES), half = Math.round(reach * SAMPLES / total);
    return even.map((_, i) => [0, 1].map((c) => {
        let sum = 0;
        for (let k = -half; k <= half; k++) sum += even[(i + k + SAMPLES) % SAMPLES][c];
        return sum / (2 * half + 1);
    }));
}

/**
 * Una curva con puntas: la suave que pasa por esos puntos, y por afuera el tramo que las une.
 * @param {number[][]} points — de punta a punta, en el plano o en el espacio
 * @param {number[][]} outside — por dónde vuelve
 * @returns {{curves: number[][][], shown: number}}
 */
function withEnds(points, outside) {
    const curve = closedCurve([...points, ...outside]), last = curve.length * (points.length - 1)
        / (points.length + outside.length);
    const lengthOf = (part) => part.slice(1).reduce((sum, point, i) => (
        sum + Math.hypot(...point.map((v, c) => v - part[i][c]))), 0);
    return {curves: [curve], shown: lengthOf(curve.slice(0, last + 1)) / lengthOf([...curve, curve[0]])};
}

/**
 * Un nudo chino, parado sobre una esquina, con las dos puntas abajo.
 * @param {number} lanes — por lado
 * @param {number} petal — ver chineseWeave()
 */
function chinese(lanes, petal) {
    const rope = chineseWeave(lanes, petal).map(([x, y, z]) => [Math.SQRT1_2 * (x + y), Math.SQRT1_2 * (y - x), z]);
    // La cuerda empieza en la punta de la oreja de abajo: las del nudo quedan a los dos lados, a la misma distancia
    const length = closedLength(rope), even = resampleClosed(rope, Math.round(length));
    const from = Math.round(EAR_GAP / 2);
    return {curves: [[...even.slice(from), ...even.slice(0, from)]], shown: 1 - EAR_GAP / length};
}

/** Por DecorativeKnot: los que se arman en el espacio, en lados. */
const ROPES = Object.freeze({
    [DecorativeKnot.CLOVERLEAF]: () => chinese(2, 2.3),
    [DecorativeKnot.PAN_CHANG]: () => chinese(4, 2.1),
    [DecorativeKnot.MONKEYS_FIST]() {
        const {points, outside} = monkeyFist();
        return withEnds(points, outside);
    },
});

/** Por DecorativeKnot: sus curvas en el cuadro, y cuántos cruces tienen; `passes`, si no alternan; `edges`, si no son
 * BOARD_EDGES. */
const SHAPES = Object.freeze({
    /** Tres arcos, de punta a punta. Cada uno pasa del otro lado del centro. */
    [DecorativeKnot.TRIQUETRA]() {
        const tip = 470, near = 135, tips = [0, 1, 2].map((k) => -TURN / 4 + k * TURN / 3);
        // El círculo que pasa por dos puntas y por el punto cercano al centro, opuesto a la tercera
        const x = -tip / 2, y = tip * Math.sin(TURN / 3), away = ((x ** 2 + y ** 2) - near ** 2) / (2 * (x - near));
        const radius = near - away, half = Math.atan2(y, x - away);
        const curve = [0, 1, 2].flatMap((k) => (
            arc(polar(away, tips[k]), radius, tips[k] + half, -2 * half)));
        return {curves: [softened(curve, 26)], crossings: 3};
    },
    /** Dos óvalos cruzados. */
    [DecorativeKnot.SOLOMON]() {
        const long = 250, wide = 160;
        const oval = (turn) => [0, 1].flatMap((side) => (
            arc(polar(long, turn + side * TURN / 2), wide, turn + side * TURN / 2 - TURN / 4, TURN / 2)));
        return {curves: [oval(0), oval(TURN / 4)], crossings: 4};
    },
    /** Tres triángulos iguales, cada uno corrido del centro hacia un lado. */
    [DecorativeKnot.VALKNUT]() {
        const size = 330, shift = 118, corners = [0, 1, 2].map((k) => -TURN / 4 + k * TURN / 3);
        return {
            curves: corners.map((toward) => softened(corners.map((angle) => {
                const [x, y] = polar(size, angle), [dx, dy] = polar(shift, toward + TURN / 12);
                return [x + dx - CENTER, y + dy - CENTER];
            }), 24)),
            crossings: 6,
        };
    },
    /** Un nudo simple con tres lazos, y las puntas hacia arriba. */
    [DecorativeKnot.STAFFORD]: () => ({
        crossings: 3, ...withEnds([
            [70, 290], [190, 350], [500, 610], [720, 740], [900, 620], [880, 400], [720, 275], [500, 250], [280, 275],
            [120, 400], [100, 620], [280, 740], [500, 610], [810, 350], [930, 290],
        ], [[960, 170], [800, 90], [500, 60], [200, 90], [40, 170]])
    }),
    /** Un ocho acostado, con una punta a cada lado. */
    [DecorativeKnot.SAVOY]: () => ({
        crossings: 4, ...withEnds([
            [50, 520], [210, 480], [440, 390], [690, 320], [860, 390], [890, 550], [790, 690], [640, 640], [500, 500],
            [360, 360], [210, 310], [110, 450], [140, 610], [310, 680], [560, 610], [790, 520], [950, 480],
        ], [[975, 330], [850, 160], [500, 110], [150, 160], [25, 330]])
    }),
    /** Un cuadrado con un lazo en cada esquina. */
    [DecorativeKnot.BOWEN]() {
        const side = 190, loop = 125;
        return {
            curves: [[0, 3, 2, 1].flatMap((k) => (
                arc(polar(Math.SQRT2 * (side + loop), TURN / 8 + k * TURN / 4), loop, -TURN / 4 + k * TURN / 4,
                    3 * TURN / 4)))],
            crossings: 4,
        };
    },
    /** Dos nudos simples iguales, uno la media vuelta del otro. Cada uno pasa por adentro del lazo del otro. */
    [DecorativeKnot.TRUE_LOVERS]() {
        const simple = [
            [400, 900], [385, 770], [355, 670], [310, 588], [265, 500], [290, 415], [370, 385], [500, 415], [560, 530],
            [505, 655], [400, 705], [300, 700], [262, 640], [300, 550], [365, 455], [385, 340],
        ];
        const turned = simple.map(([x, y]) => [BOARD - x, 1070 - y]);
        return {
            crossings: 8, passes: 'OUOOUUOUOUOOUUOU',
            ...withEnds([...simple, [400, 170], [500, 60], ...turned, [600, 900]],
                [[570, 960], [430, 960]]),
        };
    },
    /** Una onda que da `leads` vueltas y toca el borde `bights` veces. Si tienen divisores en común, son varias. */
    [DecorativeKnot.TURKS_HEAD]({leads, bights}) {
        const count = gcd(leads, bights), laps = leads / count, outer = 470;
        // Con muchos picos, una onda angosta: si no, las hebras irían y volverían casi pegadas
        const slope = 1.1 * leads / bights, wide = Math.min(leads > 3 ? 180 : 160, outer * slope / (1 + slope));
        return {
            curves: Array.from({length: count}, (_, strand) => Array.from({length: SAMPLES * laps}, (__, k) => {
                const angle = TURN * k / SAMPLES, wave = Math.cos(bights * angle / leads + TURN * strand / leads);
                return polar(outer - wide + wide * wave, angle - TURN / 4);
            })),
            crossings: bights * (leads - 1),
        };
    },
    /** Tres cuerdas de cobre y dos de plata. La primera pasa por arriba en su primer cruce, como en la caja. */
    [DecorativeKnot.ISFAHAN]() {
        const centered = (curve) => curve.map(([x, y]) => [CENTER + x, CENTER + y]);
        return {
            curves: [
                ...copperRopes().map((curve) => softened(centered(curve), 24)),
                ...silverRopes().map((points) => closedCurve(centered(points))),
            ],
            crossings: 84, edges: DENSE_EDGES,
        };
    },
});
