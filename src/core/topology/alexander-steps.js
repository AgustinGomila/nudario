/**
 * alexander-steps.js — El cálculo del polinomio de Alexander, con cada paso a la vista.
 *
 * Mismo cálculo que alexander.js, pero sobre un solo diagrama y con la matriz escrita en t.
 */

import {foxDeterminant, normalize} from './alexander.js';
import {simplestView} from './crossings.js';
import {arcRelations, buildDiagram} from './diagram.js';

/** @enum {string} — papel de un arco en un cruce, visto desde la hebra de arriba en su sentido */
export const ArcRole = Object.freeze({OVER: 'over', RIGHT: 'right', LEFT: 'left'});

/**
 * @typedef {Object} AlexanderSteps
 * @property {number[]} direction — hacia el observador
 * @property {import('./crossings.js').Crossing[]} crossings
 * @property {import('./diagram.js').Arc[]} arcs
 * @property {{over: number, right: number, left: number}[]} relations — arcos de cada cruce, por ArcRole
 * @property {number[][][]} matrix — por cruce y arco, el coeficiente [de 1, de t]
 * @property {number[]} determinant — sin la última fila ni la última columna, tal como sale
 * @property {number[]} polynomial — el anterior, sin el factor ±tᵏ
 */

/**
 * @param {import('../knots/knot.js').Knot} knot
 * @param {number} gap — corte de los arcos, como en buildDiagram
 * @param {number[]} [direction] — por defecto, la que muestra menos cruces
 * @returns {AlexanderSteps}
 */
export function alexanderSteps(knot, gap, direction = simplestView(knot).direction) {
    const {crossings, arcs} = buildDiagram(knot, direction, gap);
    const {relations, arcCount} = arcRelations(knot, crossings);
    const determinant = foxDeterminant(relations, arcCount);
    const sides = relations.map(({sign, over, incoming, outgoing}) => (
        // Con signo + la de abajo viene desde la derecha
        sign > 0 ? {over, right: incoming, left: outgoing} : {over, right: outgoing, left: incoming}));
    return {
        direction, crossings, arcs, relations: sides,
        matrix: sides.map((sidesOf) => matrixRow(sidesOf, arcCount)),
        determinant, polynomial: normalize(determinant),
    };
}

/**
 * (1 − t) · arriba + t · derecha − izquierda. Si un arco cumple dos papeles, se suman.
 * @param {{over: number, right: number, left: number}} relation — arcos del cruce
 * @param {number} arcCount
 */
function matrixRow({over, right, left}, arcCount) {
    const row = Array.from({length: arcCount}, () => [0, 0]);
    for (const [arc, constant, linear] of [[over, 1, -1], [right, 0, 1], [left, -1, 0]]) {
        row[arc][0] += constant;
        row[arc][1] += linear;
    }
    return row;
}
