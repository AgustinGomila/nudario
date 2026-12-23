/** strand-paths.js — Las cuerdas de un dibujo en SVG, cortadas donde pasan por debajo de otra. */

import {pointAt, visitsOf} from '../core/knots/drawing.js';
import {NAMESPACE} from './diagram-svg.js';
import {CssClass} from './page.js';
import {ColorProperty} from './theme.js';

/** Puntos por unidad de recorrido con que se dibuja un arco. */
const DENSITY = 2;

/**
 * Cuánto cortar de cada lado de un cruce, en puntos de la curva: por su índice, y por dónde pasa la de abajo.
 * @typedef {(k: number, visit: import('../core/knots/drawing.js').Visit) => number} CutAt
 */

/**
 * Un camino por cada tramo a la vista, con el color de su cuerda.
 * @param {Document} document
 * @param {import('../core/knots/drawing.js').Drawing} drawing
 * @param {CutAt} cutAt
 * @returns {SVGElement[]}
 */
export function strandPaths(document, drawing, cutAt) {
    return drawing.smooth.flatMap((curve, c) => arcsOf(drawing, c, cutAt).map(({from, to}) => {
        const path = createSvg(document, 'path', CssClass.STRAND);
        const steps = Math.max(1, Math.ceil((to - from) * DENSITY));
        path.style.stroke = `var(${ColorProperty.STRANDS[c % ColorProperty.STRANDS.length]})`;
        path.setAttribute('d', pathOf(
            Array.from({length: steps + 1}, (_, k) => pointAt(curve, from + k * (to - from) / steps))));
        return path;
    }));
}

/**
 * Los tramos de una cuerda entre un paso por abajo y el siguiente.
 * @param {import('../core/knots/drawing.js').Drawing} drawing
 * @param {number} curve — su índice
 * @param {CutAt} cutAt
 * @returns {{from: number, to: number}[]} como en pointAt()
 */
function arcsOf({smooth, crossings}, curve, cutAt) {
    const {length} = smooth[curve], visits = visitsOf(crossings, curve);
    const cuts = visits.flatMap(({at, k, over}, i) => {
        if (over) return [];
        // Hasta la mitad del camino al cruce vecino: más allá se cortaría otro
        const before = at - (visits[i - 1]?.at ?? visits.at(-1).at - length);
        const after = (visits[i + 1]?.at ?? visits[0].at + length) - at;
        const cut = cutAt(k, {curve, at});
        return [{from: at - Math.min(cut, before / 2), to: at + Math.min(cut, after / 2)}];
    });
    if (cuts.length === 0) return [{from: 0, to: length}];
    return cuts.map(({to}, i) => ({from: to, to: cuts[i + 1]?.from ?? cuts[0].from + length}));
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
