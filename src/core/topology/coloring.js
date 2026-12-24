/**
 * coloring.js — Coloreos de un diagrama con tres colores.
 *
 * Regla: en cada cruce, los tres arcos que se tocan son todos iguales o todos distintos. Con los
 * colores 0, 1 y 2 eso equivale a que sumen 0 módulo 3: los coloreos son las soluciones de un
 * sistema lineal, y su cantidad (una potencia de 3) no depende del diagrama.
 */

import {arcRelations} from './diagram.js';

/** Cuántos colores hay: 0, 1 y 2. Es también cuántos coloreos usan uno solo. */
export const COLORS = 3;

/**
 * Todos los coloreos, incluidos los tres de un solo color.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {import('./crossings.js').Crossing[]} crossings
 * @returns {number[][]} cada uno, el color de cada arco, en el orden de `buildDiagram`
 */
export function threeColorings(knot, crossings) {
    const {relations, arcCount} = arcRelations(knot, crossings);
    const rows = relations.map(({over, incoming, outgoing}) => {
        const row = new Uint8Array(arcCount);
        for (const arc of [over, incoming, outgoing]) row[arc] = (row[arc] + 1) % COLORS;
        return row;
    });
    let colorings = [new Array(arcCount).fill(0)];
    for (const solution of kernel(rows, arcCount)) {
        colorings = Array.from({length: COLORS}, (_, factor) => factor).flatMap((factor) =>
            colorings.map((coloring) => coloring.map((c, arc) => (c + factor * solution[arc]) % COLORS)));
    }
    return colorings;
}

/** @param {number[]} coloring */
export function usesOneColor(coloring) {
    return coloring.every((c) => c === coloring[0]);
}

/**
 * Base de las soluciones de rows · x = 0 módulo 3 (Gauss–Jordan). Modifica `rows`.
 * @param {Uint8Array[]} rows — coeficientes 0..2
 * @param {number} columns — cantidad de incógnitas
 */
function kernel(rows, columns) {
    const pivots = [], free = [];
    for (let column = 0; column < columns; column++) {
        const rank = pivots.length;
        const found = rows.findIndex((row, r) => r >= rank && row[column] !== 0);
        if (found < 0) {
            free.push(column);
            continue;
        }
        [rows[rank], rows[found]] = [rows[found], rows[rank]];
        const inverse = rows[rank][column];   // módulo 3, 1 y 2 son su propio inverso
        const pivot = rows[rank];
        // Antes de esta columna ya no le queda nada. En el lugar: se hace en cada cuadro, y con muchos cruces son miles
        for (let c = column; c < columns; c++) pivot[c] = pivot[c] * inverse % COLORS;
        for (const row of rows) {
            if (row === pivot || row[column] === 0) continue;
            const factor = COLORS - row[column];
            for (let c = column; c < columns; c++) row[c] = (row[c] + factor * pivot[c]) % COLORS;
        }
        pivots.push(column);
    }
    return free.map((column) => {
        const solution = new Array(columns).fill(0);
        solution[column] = 1;
        pivots.forEach((pivot, r) => {
            solution[pivot] = (COLORS - rows[r][column]) % COLORS;
        });
        return solution;
    });
}
