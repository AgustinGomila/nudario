/**
 * drawing.js — Un nudo dibujado a mano: curvas cerradas en el plano, y en cada cruce, cuál pasa por arriba.
 *
 * Todo el dibujo entra en su id («drawing-…»), que va en la dirección de la página: así se lo comparte, se vuelve a él
 * con «Atrás» y se lo reinicia como a cualquier otro nudo, sin guardar nada.
 */

import {closedLength, resampleClosed} from '../geometry/curves.js';
import {planeDistance} from '../geometry/vectors.js';

/** Lado del cuadro donde se dibuja: los puntos son enteros de 0 a BOARD. */
export const BOARD = 1000;
/** Más cruces no se aceptan a mano: la cuerda sería muy larga para relajarla a buen ritmo. */
export const HAND_CROSSINGS = 20;
/** Ni de un nudo ya armado, al cambiarlo: alcanza para el más largo del catálogo sin una de sus cuerdas. */
export const MAX_CROSSINGS = 60;

/** Distancia entre los puntos que se guardan de un trazo: menos que esto es temblor de la mano. */
const SPACING = 35;
/** Trazo más corto que se toma en cuenta, y mínimo de puntos. */
const MIN_LENGTH = 200;
const MIN_POINTS = 6;
/** Al cerrar un trazo se pasa de largo o no se llega: en este tramo final se busca el punto más cercano al comienzo. */
const TAIL = 0.15;
/** Tramos rectos entre dos puntos guardados. */
const SMOOTHING = 5;
/** Media altura entre las dos hebras de un cruce, en lados de la cuerda ya armada. */
const LIFT = 0.6;

const PREFIX = 'drawing-';
/** Cada coordenada, con dos cifras en base 36. */
const RADIX = 36, DIGITS = 2;
const FORMAT = /^drawing-((?:[0-9a-z]{4})+(?:\.(?:[0-9a-z]{4})+)*)-([01]*)$/;
/** Una dirección más larga no salió de acá. */
const MAX_ID = 8000;

/** @typedef {[number, number]} PlanePoint */

/**
 * Un paso de una curva por un cruce.
 * @typedef {Object} Visit
 * @property {number} curve
 * @property {number} at — punto de la curva suave + fracción
 */

/**
 * @typedef {Object} DrawnCrossing
 * @property {Visit} first — el que viene antes al recorrer las curvas en orden
 * @property {Visit} second
 * @property {boolean} firstOver
 * @property {PlanePoint} point
 * @property {number} turn — de qué lado cruza la segunda a la primera: signo de primera × segunda
 */

/**
 * @typedef {Object} Drawing
 * @property {PlanePoint[][]} curves — los puntos que se guardan
 * @property {PlanePoint[][]} smooth — las curvas que pasan por ellos, en tramos cortos
 * @property {DrawnCrossing[]} crossings
 */

// ─── Dibujar ──────────────────────────────────────────────────────────────

/**
 * Un trazo a mano alzada como curva cerrada.
 * @param {PlanePoint[]} points
 * @returns {PlanePoint[]|null} null si es muy corto
 */
export function closeStroke(points) {
    const lengths = [0];
    for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + planeDistance(points[i], points[i - 1]));
    const total = lengths.at(-1);
    if (!(total >= MIN_LENGTH)) return null;
    const tail = lengths.findIndex((length) => length >= total * (1 - TAIL));
    let end = points.length - 1;
    const gap = (i) => planeDistance(points[i], points[0]);
    for (let i = tail; i < points.length; i++) if (gap(i) < gap(end)) end = i;
    const closed = points.slice(0, end + 1).map(([x, y]) => [x, y, 0]);
    const count = Math.max(MIN_POINTS, Math.round(closedLength(closed) / SPACING));
    const clamp = (v) => Math.max(0, Math.min(BOARD, Math.round(v)));
    return resampleClosed(closed, count).map(([x, y]) => [clamp(x), clamp(y)]);
}

/**
 * Busca los cruces, y decide cuál pasa por arriba: alternando, que es lo que da nudos más anudados.
 * @param {PlanePoint[][]} curves
 * @param {Drawing|null} [previous] — el dibujo anterior, que tenía las mismas primeras curvas: sus cruces no cambian
 * @param {number} [most] — con más cruces no se acepta
 * @returns {Drawing|null} null si no se puede leer: demasiados cruces, o curvas que se tocan sin cruzarse
 */
export function createDrawing(curves, previous = null, most = HAND_CROSSINGS) {
    const smooth = curves.map(smoothCurve), crossings = findDrawnCrossings(smooth);
    if (crossings.length > most) return null;
    const known = new Map(previous?.crossings.map((crossing) => [crossingKey(crossing), crossing.firstOver]));
    const levels = alternate(curves.length, crossings, known);
    if (!levels) return null;
    crossings.forEach((crossing, k) => {
        crossing.firstOver = known.get(crossingKey(crossing)) ?? levels[k];
    });
    return {curves, smooth, crossings};
}

/**
 * Pasa por debajo la hebra que iba por arriba.
 * @param {Drawing} drawing
 * @param {number} k — índice del cruce
 * @returns {Drawing}
 */
export function flipCrossing(drawing, k) {
    const {firstOver} = drawing.crossings[k];
    return {...drawing, crossings: drawing.crossings.with(k, {...drawing.crossings[k], firstOver: !firstOver})};
}

// ─── Leer y escribir ──────────────────────────────────────────────────────

/** @param {Drawing} drawing */
export function drawingId({curves, crossings}) {
    const write = (v) => v.toString(RADIX).padStart(DIGITS, '0');
    return `${PREFIX}${curves.map((curve) => curve.flat().map(write).join('')).join('.')}-${
        crossings.map(({firstOver}) => Number(firstOver)).join('')}`;
}

/**
 * @param {string} id
 * @returns {Drawing|null} null si no es de un dibujo, o está mal escrito
 */
export function readDrawing(id) {
    const [, points, levels] = (id.length <= MAX_ID && FORMAT.exec(id)) || [];
    if (!points) return null;
    const curves = points.split('.').map((text) => Array.from({length: text.length / (2 * DIGITS)}, (_, i) => (
        [0, 1].map((c) => parseInt(text.slice((2 * i + c) * DIGITS, (2 * i + c + 1) * DIGITS), RADIX)))));
    if (curves.some((curve) => curve.length < MIN_POINTS || curve.flat().some((v) => v > BOARD))) return null;
    const drawing = createDrawing(curves, null, MAX_CROSSINGS);
    if (drawing?.crossings.length !== levels.length) return null;
    const crossings = drawing.crossings.map((crossing, k) => ({...crossing, firstOver: levels[k] === '1'}));
    return {...drawing, crossings};
}

// ─── Usar ─────────────────────────────────────────────────────────────────

/**
 * Los cruces como los da `findCrossings` en un nudo, para calcular sus invariantes.
 * @param {Drawing} drawing
 * @returns {import('../topology/crossings.js').Crossing[]}
 */
export function topologyOf({crossings}) {
    return crossings.map(({first, second, firstOver, turn}) => {
        const [over, under] = firstOver ? [first, second] : [second, first];
        return {
            over: over.at, under: under.at, overComponent: over.curve, underComponent: under.curve,
            sign: (turn > 0) === firstOver ? 1 : -1,
        };
    });
}

/**
 * Las curvas en el espacio: cada una sube o baja en sus cruces, y entre uno y otro va de a poco.
 * @param {Drawing} drawing
 * @param {number} vertices — de la cuerda que se va a armar: de ahí sale cuánto subir
 * @returns {import('../geometry/curves.js').Point[][]}
 */
export function liftDrawing({smooth, crossings}, vertices) {
    const total = smooth.reduce((sum, curve) => sum + closedLength(curve.map(([x, y]) => [x, y, 0])), 0);
    const lift = LIFT * total / vertices;
    return smooth.map((curve, c) => {
        const visits = visitsOf(crossings, c), count = curve.length;
        if (visits.length === 0) return curve.map(([x, y]) => [x, y, 0]);
        const height = ({over}) => (over ? lift : -lift);
        const heightAt = (at) => {
            const following = visits.findIndex((visit) => visit.at > at);
            const to = visits[Math.max(0, following)], from = visits.at(following < 0 ? -1 : following - 1);
            const turn = (v) => ((v % count) + count) % count;
            const u = turn(at - from.at) / (turn(to.at - from.at) || count);
            return height(from) + u * u * (3 - 2 * u) * (height(to) - height(from));
        };
        const points = curve.map(([x, y], i) => ({at: i, point: [x, y, heightAt(i)]}));
        // También justo en cada cruce, para que ahí la altura sea la que tiene que ser
        for (const visit of visits) points.push({at: visit.at, point: [...pointAt(curve, visit.at), height(visit)]});
        // La y de la pantalla va para abajo
        return points.sort((a, b) => a.at - b.at).map(({point: [x, y, z]}) => [x, -y, z]);
    });
}

/**
 * Por dónde pasa una curva, en orden.
 * @param {DrawnCrossing[]} crossings
 * @param {number} curve
 * @returns {{at: number, k: number, over: boolean}[]} `k`: índice del cruce
 */
export function visitsOf(crossings, curve) {
    return crossings.flatMap(({first, second, firstOver}, k) => [
        ...(first.curve === curve ? [{at: first.at, k, over: firstOver}] : []),
        ...(second.curve === curve ? [{at: second.at, k, over: !firstOver}] : []),
    ]).sort((a, b) => a.at - b.at);
}

/**
 * Un punto de una curva suave.
 * @param {PlanePoint[]} curve
 * @param {number} at — índice + fracción; puede dar más de una vuelta
 * @returns {PlanePoint}
 */
export function pointAt(curve, at) {
    const i = Math.floor(at), t = at - i, n = curve.length;
    const a = curve[((i % n) + n) % n], b = curve[(((i + 1) % n) + n) % n];
    return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
}

// ─── Piezas ───────────────────────────────────────────────────────────────

/** Curva de Catmull–Rom que pasa por los puntos. @param {PlanePoint[]} points @returns {PlanePoint[]} */
export function smoothCurve(points) {
    const n = points.length;
    return points.flatMap((p1, i) => {
        const p0 = points[(i + n - 1) % n], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
        return Array.from({length: SMOOTHING}, (_, k) => {
            const t = k / SMOOTHING;
            return [0, 1].map((c) => {
                const b = (p2[c] - p0[c]) / 2, e = (p3[c] - p1[c]) / 2, d = p2[c] - p1[c];
                return p1[c] + t * (b + t * (3 * d - 2 * b - e + t * (b + e - 2 * d)));
            });
        });
    });
}

/**
 * @param {PlanePoint[][]} curves — suaves
 * @returns {DrawnCrossing[]} en el orden en que aparecen; `firstOver` queda sin decidir
 */
function findDrawnCrossings(curves) {
    const edges = curves.flatMap((points, curve) => points.map((from, i) => (
        {curve, i, count: points.length, from, to: points[(i + 1) % points.length]})));
    const crossings = [];
    edges.forEach((a, k) => {
        const ux = a.to[0] - a.from[0], uy = a.to[1] - a.from[1];
        for (const b of edges.slice(k + 1)) {
            if (a.curve === b.curve && (b.i - a.i === 1 || b.i - a.i === a.count - 1)) continue;
            if (Math.max(b.from[0], b.to[0]) < Math.min(a.from[0], a.to[0])
                || Math.min(b.from[0], b.to[0]) > Math.max(a.from[0], a.to[0])) continue;
            const vx = b.to[0] - b.from[0], vy = b.to[1] - b.from[1], turn = ux * vy - uy * vx;
            if (turn === 0) continue;
            const wx = b.from[0] - a.from[0], wy = b.from[1] - a.from[1];
            const s = (wx * vy - wy * vx) / turn, t = (wx * uy - wy * ux) / turn;
            if (s < 0 || s >= 1 || t < 0 || t >= 1) continue;
            crossings.push({
                first: {curve: a.curve, at: a.i + s}, second: {curve: b.curve, at: b.i + t}, firstOver: true,
                point: [a.from[0] + s * ux, a.from[1] + s * uy],
                // La y va para abajo: visto en el papel, el giro es el contrario
                turn: -Math.sign(turn),
            });
        }
    });
    return crossings;
}

/** Lo que identifica a un cruce mientras sus curvas no cambien. @param {DrawnCrossing} crossing */
const crossingKey = ({first, second}) => [first.curve, first.at, second.curve, second.at].join();

/**
 * Reparte arriba y abajo para que cada curva los alterne. En el plano siempre se puede.
 * @param {number} curveCount
 * @param {DrawnCrossing[]} crossings
 * @param {Map<string, boolean>} known — `firstOver` de los que ya estaban, por crossingKey(): se sigue la alternancia
 *   de ellos
 * @returns {boolean[]|null} `firstOver` de cada cruce; null si no cierra, porque algún cruce se leyó mal
 */
function alternate(curveCount, crossings, known) {
    /** Por cruce: el lugar que ocupa cada paso en su curva. */
    const order = crossings.map(() => ({}));
    for (let c = 0; c < curveCount; c++) {
        const visits = visitsOf(crossings.map((crossing) => ({...crossing, firstOver: true})), c);
        if (visits.length % 2) return null;
        visits.forEach(({k, over}, i) => {
            order[k][over ? 'first' : 'second'] = i;
        });
    }
    /** Por curva: si su primer paso va por arriba (0) o por abajo (1). */
    const phase = new Array(curveCount).fill(null);
    const levels = crossings.map(() => null);
    const spread = (start) => {
        const pending = [start];
        while (pending.length) {
            const curve = pending.pop();
            for (let k = 0; k < crossings.length; k++) {
                const {first, second} = crossings[k];
                if (first.curve !== curve && second.curve !== curve) continue;
                const byFirst = first.curve === curve;
                const over = (phase[curve] + order[k][byFirst ? 'first' : 'second']) % 2 === 0;
                levels[k] = byFirst ? over : !over;
                const other = byFirst ? second.curve : first.curve;
                if (phase[other] !== null) continue;
                phase[other] = (order[k][byFirst ? 'second' : 'first'] + (over ? 1 : 0)) % 2;
                pending.push(other);
            }
        }
    };
    for (let c = 0; c < curveCount; c++) {
        if (phase[c] !== null) continue;
        const guide = crossings.findIndex((crossing) => crossing.first.curve === c && known.has(crossingKey(crossing)));
        phase[c] = guide < 0 ? 0 : (order[guide].first + (known.get(crossingKey(crossings[guide])) ? 0 : 1)) % 2;
        spread(c);
    }
    const fits = crossings.every(({first, second}, k) => (
        (phase[first.curve] + order[k].first + phase[second.curve] + order[k].second) % 2 === 1));
    return fits ? levels : null;
}
