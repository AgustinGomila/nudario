/**
 * celtic.js — Nudos célticos: una trama sobre una grilla, recta o circular, en la que se cambian cruces por muros.
 *
 * Los lugares de la grilla son los puntos (x, y) con x + y impar. Las hebras van en diagonal de uno a otro: en los del
 * borde rebotan, y en los de adentro se cruzan con otra, o rebotan las dos si hay un muro. Arriba y abajo se alternan
 * solos, según la fila: por eso el resultado es siempre un diagrama alternante.
 *
 * Toda la trama entra en su id («celtico-…»), como la de un dibujo a mano.
 */

import {BOARD} from './drawing.js';

/** PANEL: la grilla regular. WHEEL: la misma, cerrada en un anillo. @enum {string} */
export const Layout = Object.freeze({PANEL: 'panel', WHEEL: 'rueda'});

/** Qué hay en un lugar. UPRIGHT: un muro parado, o hacia el centro. FLAT: uno acostado, o a lo largo del anillo. */
export const Mark = Object.freeze({CROSSING: 0, UPRIGHT: 1, FLAT: 2});

/**
 * Por Layout: columnas y filas posibles. En una rueda son sectores y anillos. Con más, los coeficientes de Alexander no
 * entrarían en el módulo con que se calculan (tests/celtic.test.js).
 */
export const LIMITS = Object.freeze({
    [Layout.PANEL]: Object.freeze({columns: Object.freeze([2, 6]), rows: Object.freeze([1, 4])}),
    [Layout.WHEEL]: Object.freeze({columns: Object.freeze([3, 12]), rows: Object.freeze([1, 2])}),
});

/** Puntos por cada paso por un lugar; el del medio cae justo en él. */
const SAMPLES = 8;
/** Lo que ocupa el dibujo, respecto del lado del cuadro, y el hueco más chico de una rueda, respecto de su radio. */
const FILL = 0.92, MIN_HOLE = 0.25;

const FORMAT = /^celtico-(panel|rueda)-(\d{1,2})x(\d)-([012]*)$/;

/**
 * @typedef {Object} CelticPattern
 * @property {string} layout — Layout
 * @property {number} columns
 * @property {number} rows
 * @property {readonly number[]} marks — Mark de cada lugar, en el orden de spotsOf()
 */

/**
 * @typedef {Object} Spot
 * @property {number} x — medias columnas
 * @property {number} y — medias filas; en una rueda, desde el centro
 */

/**
 * Los lugares donde puede haber un cruce o un muro, por filas.
 * @param {{layout: string, columns: number, rows: number}} size
 * @returns {Spot[]}
 */
export function spotsOf({layout, columns, rows}) {
    const spots = [], first = layout === Layout.WHEEL ? 0 : 1;
    for (let y = 1; y < 2 * rows; y++) {
        for (let x = first; x < 2 * columns; x++) if ((x + y) % 2) spots.push({x, y});
    }
    return spots;
}

/**
 * La trama sin muros.
 * @param {string} layout — Layout
 * @param {number} columns
 * @param {number} rows
 * @returns {CelticPattern}
 */
export function plainPattern(layout, columns, rows) {
    const size = {layout, columns, rows};
    return {...size, marks: spotsOf(size).map(() => Mark.CROSSING)};
}

/**
 * Los lugares que ocupa uno al reflejar un panel en sus dos ejes, o al girar una rueda de a un sector.
 * @param {CelticPattern} pattern
 * @param {number} k — índice del lugar
 * @returns {number[]} índices, con el propio
 */
export function symmetricSpots({layout, columns, rows}, k) {
    const spots = spotsOf({layout, columns, rows}), {x, y} = spots[k];
    const same = layout === Layout.WHEEL ? (spot) => spot.y === y
        : (spot) => [x, 2 * columns - x].includes(spot.x) && [y, 2 * rows - y].includes(spot.y);
    return spots.flatMap((spot, i) => (same(spot) ? [i] : []));
}

/**
 * @param {CelticPattern} pattern
 * @param {readonly number[]} indices — de los lugares que cambian
 * @param {number} mark — Mark
 * @returns {CelticPattern}
 */
export function withMark(pattern, indices, mark) {
    return {...pattern, marks: pattern.marks.map((old, k) => (indices.includes(k) ? mark : old))};
}

/**
 * La misma trama con otro tamaño. Los muros se conservan contando desde el borde más cercano, y en una rueda se repiten
 * al dar la vuelta: así, una trama simétrica lo sigue siendo.
 * @param {CelticPattern} pattern
 * @param {number} columns
 * @param {number} rows
 * @returns {CelticPattern}
 */
export function resized(pattern, columns, rows) {
    const {layout} = pattern, plain = plainPattern(layout, columns, rows);
    const known = new Map(spotsOf(pattern).map(({x, y}, k) => [spotKey(x, y), pattern.marks[k]]));
    const fromEdge = (v, half, oldHalf) => (v <= half ? v : v - 2 * half + 2 * oldHalf);
    return {...plain, marks: spotsOf(plain).map(({x, y}) => {
        const oldX = layout === Layout.WHEEL ? x % (2 * pattern.columns) : fromEdge(x, columns, pattern.columns);
        return known.get(spotKey(oldX, fromEdge(y, rows, pattern.rows))) ?? Mark.CROSSING;
    })};
}

/** Cuántas cuerdas tiene la trama sin muros. @param {{layout: string, columns: number, rows: number}} size */
export const plainStrandCount = ({layout, columns, rows}) => (
    divisor(columns, layout === Layout.WHEEL ? 2 * rows : rows));

/** @param {CelticPattern} pattern */
export const celticId = ({layout, columns, rows, marks}) => `celtico-${layout}-${columns}x${rows}-${marks.join('')}`;

/**
 * @param {string} id
 * @returns {CelticPattern|null} null si no es de una trama, o está mal escrito
 */
export function readCeltic(id) {
    const [, layout, ...rest] = FORMAT.exec(id) ?? [];
    if (!layout) return null;
    const [columns, rows] = rest.map(Number), marks = [...rest[2]].map(Number), limits = LIMITS[layout];
    const fits = (value, [least, most]) => value >= least && value <= most;
    if (!fits(columns, limits.columns) || !fits(rows, limits.rows)) return null;
    const pattern = {layout, columns, rows, marks};
    return marks.length === spotsOf(pattern).length ? pattern : null;
}

/**
 * Lleva un punto de la grilla al cuadro donde se dibuja (BOARD).
 * @param {{layout: string, columns: number, rows: number}} size
 * @returns {(x: number, y: number) => import('./drawing.js').PlanePoint}
 */
export function placeOnBoard({layout, columns, rows}) {
    const middle = BOARD / 2;
    if (layout === Layout.PANEL) {
        const step = FILL * BOARD / (2 * Math.max(columns, rows));
        return (x, y) => [middle + step * (x - columns), middle + step * (y - rows)];
    }
    // El hueco con que, a mitad del anillo, cada paso mide lo mismo a lo ancho que a lo largo
    const slope = Math.PI * rows / columns, outer = FILL * middle;
    const inner = outer * Math.max(MIN_HOLE, (1 - slope) / (1 + slope));
    return (x, y) => {
        const radius = inner + (outer - inner) * y / (2 * rows), angle = Math.PI * x / columns;
        return [middle + radius * Math.sin(angle), middle - radius * Math.cos(angle)];
    };
}

/**
 * La trama como dibujo: sus cuerdas en el plano y sus cruces.
 * @param {CelticPattern} pattern
 * @returns {import('./drawing.js').Drawing}
 */
export function celticDrawing(pattern) {
    const place = placeOnBoard(pattern), crossings = new Map();
    const curves = traceStrands(pattern).map((passes, curve) => passes.flatMap((pass, i) => {
        const {x, y, crosses, dx, dy} = pass, points = passPoints(pass).map(([px, py]) => place(px, py));
        if (crosses) {
            const visit = {curve, at: SAMPLES * i + SAMPLES / 2}, key = spotKey(x, y), known = crossings.get(key);
            const along = [0, 1].map((c) => points[SAMPLES / 2 + 1][c] - points[SAMPLES / 2 - 1][c]);
            // Una fila sí y una no, la que va para un lado y la que va para el otro
            if (!known) {
                crossings.set(key, {first: visit, firstOver: (dx === dy) === (y % 2 === 1), point: place(x, y), along});
            } else Object.assign(known, {second: visit, turn: turnOf(known.along, along)});
        }
        return points;
    }));
    return {
        curves, smooth: curves,
        crossings: [...crossings.values()].map(({along: _, ...crossing}) => crossing),
    };
}

/**
 * De qué lado cruza la segunda a la primera. La y va para abajo: visto en el papel, el giro es el contrario.
 * @param {number[]} first — hacia dónde va, xy
 * @param {number[]} second
 */
const turnOf = ([ax, ay], [bx, by]) => -Math.sign(ax * by - ay * bx);

/**
 * El paso de una hebra por un lugar.
 * @typedef {Object} Pass
 * @property {number} x
 * @property {number} y
 * @property {boolean} crosses — sigue derecho por un cruce; si no, rebota
 * @property {number} dx — hacia dónde llega, ±1
 * @property {number} dy
 * @property {number} outX — hacia dónde sale, ±1
 * @property {number} outY
 */

/**
 * Sigue cada cuerda hasta que se cierra.
 * @param {CelticPattern} pattern
 * @returns {Pass[][]} una lista por cuerda
 */
function traceStrands(pattern) {
    const {layout, columns, rows} = pattern, width = 2 * columns, height = 2 * rows;
    const wheel = layout === Layout.WHEEL, wrap = (x) => (wheel ? (x + width) % width : x);
    const marks = new Map(spotsOf(pattern).map(({x, y}, k) => [spotKey(x, y), pattern.marks[k]]));
    const markAt = (x, y) => marks.get(spotKey(x, y)) ?? (y === 0 || y === height ? Mark.FLAT : Mark.UPRIGHT);
    const walked = new Set(), strands = [];
    // Todo tramo une un lugar con uno de la fila siguiente
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < (wheel ? width : width + 1); x++) {
            for (const side of [1, -1]) {
                const inside = wheel || (x + side >= 0 && x + side <= width);
                if ((x + y) % 2 === 0 || !inside || walked.has(edgeKey(x, y, side))) continue;
                strands.push(follow(wrap(x + side), y + 1, side));
            }
        }
    }
    return strands;

    /**
     * Una cuerda, desde el tramo con el que se llega a un lugar bajando en diagonal.
     * @param {number} x
     * @param {number} y
     * @param {number} dx — hacia qué lado baja, ±1
     * @returns {Pass[]}
     */
    function follow(x, y, dx) {
        const passes = [];
        for (let dy = 1; ;) {
            const fromX = wrap(x - dx), key = dy > 0 ? edgeKey(fromX, y - 1, dx) : edgeKey(x, y, -dx);
            if (walked.has(key)) return passes;
            walked.add(key);
            const mark = markAt(x, y);
            const outX = mark === Mark.UPRIGHT ? -dx : dx, outY = mark === Mark.FLAT ? -dy : dy;
            passes.push({x, y, crosses: mark === Mark.CROSSING, dx, dy, outX, outY});
            [x, y, dx, dy] = [wrap(x + outX), y + outY, outX, outY];
        }
    }
}

/** Nombre de un lugar. @param {number} x @param {number} y */
const spotKey = (x, y) => `${x},${y}`;

/** Máximo común divisor. @param {number} a @param {number} b @returns {number} */
const divisor = (a, b) => (b ? divisor(b, a % b) : a);

/**
 * Nombre de un tramo: el lugar de donde baja, y hacia qué lado.
 * @param {number} x
 * @param {number} y
 * @param {number} side — ±1
 */
const edgeKey = (x, y, side) => `${x},${y},${side}`;

/**
 * El camino entre la mitad de un tramo y la del siguiente: derecho en un cruce, y si no, una parábola que rebota.
 * @param {Pass} pass
 * @returns {number[][]} xy en la grilla, sin el último, que es del paso siguiente
 */
function passPoints({x, y, dx, dy, outX, outY}) {
    const from = [x - dx / 2, y - dy / 2], to = [x + outX / 2, y + outY / 2];
    return Array.from({length: SAMPLES}, (_, k) => {
        const t = k / SAMPLES, a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t ** 2;
        return [a * from[0] + b * x + c * to[0], a * from[1] + b * y + c * to[1]];
    });
}
