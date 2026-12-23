/** arc-figure.js — Una presentación de arcos en SVG, con el color de cada cuerda, y escrita como pares de números. */

import {CssClass} from './page.js';
import {createSvg} from './strand-paths.js';
import {STRINGS} from './strings.js';
import {ColorProperty} from './theme.js';

/** Hueco que deja un tramo horizontal a cada lado del vertical que lo tapa, en casilleros. */
const GAP = 0.27;
/** Con un espacio que no se parte: un par no queda en dos renglones. */
const PAIR_SEPARATOR = ',\u00a0';

/** @typedef {import('../core/topology/arc-presentation.js').ArcPresentation} ArcPresentation */

/**
 * Reemplaza lo que haya en `svg` por el dibujo.
 * @param {SVGSVGElement} svg
 * @param {ArcPresentation} presentation
 */
export function drawArcs(svg, {rows, ropes}) {
    const n = rows.length, x = (column) => column - 1 / 2, y = (row) => n - row - 1 / 2;
    const columns = columnsOf(rows);
    const add = (rope, d) => {
        const path = createSvg(svg.ownerDocument, 'path', CssClass.STRAND);
        path.style.stroke = `var(${ColorProperty.STRANDS[rope % ColorProperty.STRANDS.length]})`;
        path.setAttribute('d', d);
        return path;
    };
    const flat = rows.map((ends, row) => {
        const [from, to] = ends.toSorted((a, b) => a - b);
        const cuts = overs(columns, row, from, to).map((column) => `H${x(column) - GAP}M${x(column) + GAP} ${y(row)}`);
        return add(ropes[row], `M${x(from)} ${y(row)}${cuts.join('')}H${x(to)}`);
    });
    const upright = columns.map(([low, high], k) => add(ropes[low], `M${x(k + 1)} ${y(low)}V${y(high)}`));
    svg.setAttribute('viewBox', `0 0 ${n} ${n}`);
    svg.setAttribute('aria-label', STRINGS.arcs.label(n));
    svg.replaceChildren(...flat, ...upright);
}

/**
 * De abajo hacia arriba, qué columnas une cada fila: «(5, 2), (1, 3)…».
 * @param {ArcPresentation} presentation
 */
export const arcPairs = ({rows}) => rows.map((ends) => `(${ends.join(PAIR_SEPARATOR)})`).join(', ');

/**
 * Las dos filas que une cada columna, de abajo hacia arriba.
 * @param {ArcPresentation['rows']} rows
 * @returns {number[][]}
 */
function columnsOf(rows) {
    const columns = rows.map(() => []);
    rows.forEach((ends, row) => ends.forEach((column) => columns[column - 1].push(row)));
    return columns;
}

/**
 * Las columnas que pasan por arriba de una fila, de izquierda a derecha.
 * @param {number[][]} columns — de columnsOf()
 * @param {number} row
 * @param {number} from — la columna donde empieza
 * @param {number} to — ídem, donde termina
 */
function overs(columns, row, from, to) {
    return columns.flatMap(([low, high], k) => (
        k + 1 > from && k + 1 < to && low < row && row < high ? [k + 1] : []));
}
