/**
 * diagram.js — Diagrama plano de un nudo: los arcos que se dibujan y sus cruces.
 *
 * En cada cruce la hebra de abajo se corta. Lo que queda son los arcos del diagrama, los mismos
 * con los que se calcula el polinomio de Alexander.
 */

import {wrap} from '../geometry/curves.js';
import {findCrossings, viewBasis} from './crossings.js';

/** Tope del corte sobre la curva, en múltiplos de `gap`: con hebras casi paralelas no tendría fin. */
const MAX_CUT = 4;
/** Avance con el que se busca el final del corte, en lados. */
const CUT_STEP = 0.1;

/**
 * @typedef {Object} Arc
 * @property {number} component
 * @property {number} from — posición sobre la componente: vértice + fracción, desde su inicio
 * @property {number} to — mayor que `from`; puede pasar del final y seguir desde el principio
 */

/**
 * @param {import('../knots/knot.js').Knot} knot
 * @param {number[]} direction — hacia el observador
 * @param {number} gap — distancia, en el plano, entre el final de un arco y la hebra que lo tapa
 * @param {Int32Array} [pairs] — como en findCrossings
 * @returns {{crossings: import('./crossings.js').Crossing[], arcs: Arc[]}}
 */
export function buildDiagram(knot, direction, gap, pairs) {
    const crossings = findCrossings(knot, direction, pairs);
    const basis = viewBasis(direction);
    const arcs = knot.components.flatMap((_, component) => componentArcs(knot, crossings, component, basis, gap));
    return {crossings, arcs};
}

/**
 * Qué arcos se tocan en cada cruce. Los numera igual que `buildDiagram`: por componente, cada uno
 * empieza donde termina un paso por abajo.
 * @param {{components: Object[]}} knot — un Knot, o solo sus cuerdas: la forma no hace falta
 * @param {import('./crossings.js').Crossing[]} crossings
 * @returns {{relations: {sign: 1|-1, over: number, incoming: number, outgoing: number}[], arcCount: number}}
 *   `incoming` y `outgoing` son los dos arcos de la hebra cortada, en el sentido de la curva
 */
export function arcRelations(knot, crossings) {
    const relations = crossings.map(({sign}) => ({sign, over: -1, incoming: -1, outgoing: -1}));
    let arcCount = 0;
    knot.components.forEach((_, component) => {
        const events = [];
        crossings.forEach((c, k) => {
            if (c.overComponent === component) events.push({at: c.over, k, under: false});
            if (c.underComponent === component) events.push({at: c.under, k, under: true});
        });
        events.sort((a, b) => a.at - b.at);
        // Un anillo que nunca pasa por abajo es un arco entero
        const own = Math.max(1, events.filter((e) => e.under).length);
        let arc = own - 1;   // el último da la vuelta y pasa por el inicio
        for (const {k, under} of events) {
            if (under) {
                relations[k].incoming = arcCount + arc;
                arc = (arc + 1) % own;
                relations[k].outgoing = arcCount + arc;
            } else {
                relations[k].over = arcCount + arc;
            }
        }
        arcCount += own;
    });
    return {relations, arcCount};
}

/**
 * Los arcos de una componente, cortados donde pasa por abajo.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {import('./crossings.js').Crossing[]} crossings — todos los de la vista
 * @param {number} component
 * @param {ReturnType<typeof viewBasis>} basis
 * @param {number} gap — como en buildDiagram
 */
function componentArcs(knot, crossings, component, basis, gap) {
    const {start, count} = knot.components[component];
    const events = [];
    for (const crossing of crossings) {
        if (crossing.overComponent === component) events.push({at: crossing.over - start, crossing: null});
        if (crossing.underComponent === component) events.push({at: crossing.under - start, crossing});
    }
    events.sort((a, b) => a.at - b.at);

    const cuts = [];
    events.forEach(({at, crossing}, k) => {
        if (!crossing) return;
        // Hasta la mitad del camino al paso vecino: más allá se cortaría otro cruce
        const previous = k > 0 ? events[k - 1].at : events.at(-1).at - count;
        const following = k + 1 < events.length ? events[k + 1].at : events[0].at + count;
        const before = (at - previous) / 2, after = (following - at) / 2;
        const clears = clearanceTest(knot, crossing, basis, gap);
        cuts.push({
            from: at - cutLength(clears, -1, Math.min(before, MAX_CUT * gap)),
            to: at + cutLength(clears, 1, Math.min(after, MAX_CUT * gap)),
        });
    });
    if (cuts.length === 0) return [{component, from: 0, to: count}];
    return cuts.map(({to}, k) => {
        const next = k + 1 < cuts.length ? cuts[k + 1].from : cuts[0].from + count;
        return {component, from: to, to: next};
    });
}

/**
 * Cuánto hay que cortar desde el cruce hacia un lado para que la hebra de abajo se separe.
 * @param {(offset: number) => boolean} clears — de clearanceTest()
 * @param {1|-1} sign — hacia qué lado
 * @param {number} limit — largo máximo, en vértices
 */
function cutLength(clears, sign, limit) {
    let length = 0;
    while (length < limit && !clears(sign * length)) length += CUT_STEP;
    return Math.min(length, limit);
}

/**
 * Función que dice si la hebra de abajo, a `offset` del cruce, ya se separó de la de arriba.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {import('./crossings.js').Crossing} crossing
 * @param {ReturnType<typeof viewBasis>} basis
 * @param {number} gap — a qué distancia, en el plano, se la da por separada
 */
function clearanceTest(knot, {over, under, underComponent}, {right, up}, gap) {
    const {positions: p, next} = knot;
    const {start, count} = knot.components[underComponent];
    const [rx, ry, rz] = right, [ux, uy, uz] = up;
    // Sin armar arrays: son miles por cuadro
    const along = (vertex) => p[3 * vertex] * rx + p[3 * vertex + 1] * ry + p[3 * vertex + 2] * rz;
    const above = (vertex) => p[3 * vertex] * ux + p[3 * vertex + 1] * uy + p[3 * vertex + 2] * uz;
    const edge = Math.floor(over), ax = along(edge), ay = above(edge), bx = along(next[edge]), by = above(next[edge]);
    const length = Math.hypot(bx - ax, by - ay) || 1;
    const nx = (ay - by) / length, ny = (bx - ax) / length;
    const distance = (vertex) => (along(vertex) - ax) * nx + (above(vertex) - ay) * ny;
    // Sobre un lado, la distancia va pareja de una punta a la otra: se calcula solo al pasar a otro
    let side = -1, first = 0, last = 0;
    return (offset) => {
        const at = wrap(under - start + offset, count), vertex = Math.floor(at);
        if (vertex !== side) {
            side = vertex;
            first = distance(start + vertex);
            last = distance(next[start + vertex]);
        }
        return Math.abs(first + (at - vertex) * (last - first)) >= gap;
    };
}
