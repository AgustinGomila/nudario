/** strand-paths.js — Las cuerdas de un dibujo en SVG, cortadas donde pasan por debajo de otra. */

import {planeDistance} from '../core/geometry/vectors.js';
import {pointAt, visitsOf} from '../core/knots/drawing.js';
import {NAMESPACE} from './diagram-svg.js';
import {CssClass} from './page.js';
import {ColorProperty} from './theme.js';

/** Puntos por unidad de recorrido con que se dibuja un arco. */
const DENSITY = 2;
/** Hasta dónde puede llegar un corte a lo largo de la cuerda, en grosores: si no, dos casi paralelas no se verían. */
const MAX_CUT = 6;
/** Con qué paso se busca dónde cortar, en grosores: menos que cualquier corte. */
const CUT_STEP = 0.25;

/**
 * Del eje de la cuerda de arriba al corte de la de abajo, en grosores, por el índice del cruce; 0: no se corta.
 * @typedef {(k: number) => number} CutAt
 */

/**
 * Una figura por cada tramo a la vista, con el color de su cuerda.
 * @param {Document} document
 * @param {import('../core/knots/drawing.js').Drawing} drawing
 * @param {number} rope — grosor
 * @param {CutAt} cutAt
 * @returns {SVGElement[]}
 */
export function strandPaths(document, drawing, rope, cutAt) {
    return strandOutlines(drawing, rope, cutAt).map(({curve, points}) => {
        const path = createSvg(document, 'path', CssClass.STRAND);
        path.style.fill = `var(${ColorProperty.STRANDS[curve % ColorProperty.STRANDS.length]})`;
        path.setAttribute('d', `${pathOf(points)}Z`);
        return path;
    });
}

/**
 * El contorno de cada tramo a la vista: un borde de ida y el otro de vuelta. Cada borde se corta por su lado, y así el
 * extremo queda paralelo a la cuerda que pasa por arriba, con cualquier ángulo.
 * @param {import('../core/knots/drawing.js').Drawing} drawing
 * @param {number} rope — grosor
 * @param {CutAt} cutAt
 * @returns {{curve: number, points: import('../core/knots/drawing.js').PlanePoint[]}[]} `curve`: índice de su cuerda
 */
export function strandOutlines(drawing, rope, cutAt) {
    return drawing.smooth.flatMap((points, curve) => {
        const [left, right] = [rope / 2, -rope / 2].map((offset) => (
            arcsOf(drawing, curve, offset, rope, cutAt).map(({from, to}) => {
                const steps = Math.max(1, Math.ceil((to - from) * DENSITY));
                return Array.from({length: steps + 1},
                    (_, k) => besideAt(points, from + k * (to - from) / steps, offset));
            })));
        return left.map((edge, i) => ({curve, points: [...edge, ...right[i].reverse()]}));
    });
}

/**
 * Los tramos de un borde de una cuerda entre un paso por abajo y el siguiente.
 * @param {import('../core/knots/drawing.js').Drawing} drawing
 * @param {number} curve — su índice
 * @param {number} offset — del eje al borde, con signo
 * @param {number} rope — grosor
 * @param {CutAt} cutAt
 * @returns {{from: number, to: number}[]} como en pointAt()
 */
function arcsOf({smooth, crossings}, curve, offset, rope, cutAt) {
    const points = smooth[curve], {length} = points, visits = visitsOf(crossings, curve);
    const cuts = visits.flatMap(({at, k, over}, i) => {
        if (over) return [];
        // Hasta la mitad del camino al cruce vecino: más allá se cortaría otro
        const before = at - (visits[i - 1]?.at ?? visits.at(-1).at - length);
        const after = (visits[i + 1]?.at ?? visits[0].at + length) - at;
        const {first, second, firstOver} = crossings[k], above = firstOver ? first : second;
        const reach = MAX_CUT * rope, distance = cutAt(k) * rope;
        const line = piece(smooth[above.curve], above.at, reach), most = reach / spacingAt(points, at);
        const cut = (side, limit) => {
            const gap = (u) => distanceToLine(besideAt(points, at + side * u, offset), line) - distance;
            return firstZero(gap, Math.min(most, limit), CUT_STEP * most / MAX_CUT);
        };
        return [{from: at - cut(-1, before / 2), to: at + cut(1, after / 2)}];
    });
    if (cuts.length === 0) return [{from: 0, to: length}];
    return cuts.map(({to}, i) => ({from: to, to: cuts[i + 1]?.from ?? cuts[0].from + length}));
}

/**
 * Dónde deja de ser negativa una función, desde 0.
 * @param {(u: number) => number} f
 * @param {number} limit — lo que da si no pasa antes
 * @param {number} step — con el que se la recorre
 */
function firstZero(f, limit, step) {
    let previous = f(0);
    if (previous >= 0) return 0;
    const steps = Math.ceil(limit / step);
    for (let k = 1; k <= steps; k++) {
        const value = f(k * limit / steps);
        if (value >= 0) return (k - value / (value - previous)) * limit / steps;
        previous = value;
    }
    return limit;
}

/**
 * Un punto a un costado de una curva.
 * @param {import('../core/knots/drawing.js').PlanePoint[]} curve
 * @param {number} at — como en pointAt()
 * @param {number} offset — distancia, con signo
 * @returns {import('../core/knots/drawing.js').PlanePoint}
 */
function besideAt(curve, at, offset) {
    const [x, y] = pointAt(curve, at), from = pointAt(curve, at - 0.5), to = pointAt(curve, at + 0.5);
    const scale = offset / (planeDistance(from, to) || 1);
    return [x - scale * (to[1] - from[1]), y + scale * (to[0] - from[0])];
}

/**
 * Lo que mide una unidad de recorrido en un lugar de una curva.
 * @param {import('../core/knots/drawing.js').PlanePoint[]} curve
 * @param {number} at — como en pointAt()
 */
const spacingAt = (curve, at) => planeDistance(pointAt(curve, at - 0.5), pointAt(curve, at + 0.5)) || 1;

/**
 * El pedazo de una curva alrededor de un lugar.
 * @param {import('../core/knots/drawing.js').PlanePoint[]} curve
 * @param {number} at — como en pointAt()
 * @param {number} reach — distancia, aproximada, a cada lado
 * @returns {import('../core/knots/drawing.js').PlanePoint[]}
 */
function piece(curve, at, reach) {
    const half = Math.min(curve.length / 2, reach / spacingAt(curve, at));
    const from = at - half, to = at + half, points = [pointAt(curve, from)];
    for (let i = Math.floor(from) + 1; i < to; i++) points.push(pointAt(curve, i));
    return [...points, pointAt(curve, to)];
}

/**
 * Distancia de un punto a una línea quebrada.
 * @param {import('../core/knots/drawing.js').PlanePoint} point
 * @param {import('../core/knots/drawing.js').PlanePoint[]} line
 */
function distanceToLine(point, line) {
    let least = Infinity;
    for (let i = 1; i < line.length; i++) {
        const [ax, ay] = line[i - 1], ux = line[i][0] - ax, uy = line[i][1] - ay;
        const along = ((point[0] - ax) * ux + (point[1] - ay) * uy) / (ux * ux + uy * uy || 1);
        const t = Math.max(0, Math.min(1, along));
        least = Math.min(least, planeDistance(point, [ax + t * ux, ay + t * uy]));
    }
    return least;
}

/** @param {import('../core/knots/drawing.js').PlanePoint[]} points */
export function pathOf(points) {
    return `M${points.map((point) => point.map((v) => v.toFixed(1)).join(' ')).join('L')}`;
}

/**
 * @param {Document} document
 * @param {string} name — etiqueta de SVG
 * @param {string} className — CssClass
 * @returns {SVGElement}
 */
export function createSvg(document, name, className) {
    const element = document.createElementNS(NAMESPACE, name);
    element.setAttribute('class', className);
    return element;
}

/**
 * Un círculo transparente que se toca, o se elige con el teclado, para cambiar un cruce.
 * @param {Document} document
 * @param {import('../core/knots/drawing.js').PlanePoint} center
 * @param {number} radius
 * @param {string} label
 */
export function createSwitch(document, [x, y], radius, label) {
    const circle = createSvg(document, 'circle', CssClass.SWITCH);
    for (const [name, value] of Object.entries({
        cx: x, cy: y, r: radius, tabindex: 0, role: 'button', 'aria-label': label,
    })) circle.setAttribute(name, String(value));
    return circle;
}
