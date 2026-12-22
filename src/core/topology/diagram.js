/**
 * diagram.js — Diagrama plano de un nudo: los arcos que se dibujan y sus cruces.
 *
 * En cada cruce la hebra de abajo se corta. Lo que queda son los arcos del diagrama, los mismos
 * con los que se calcula el polinomio de Alexander.
 */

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
 * @returns {{crossings: import('./crossings.js').Crossing[], arcs: Arc[]}}
 */
export function buildDiagram(knot, direction, gap) {
    const crossings = findCrossings(knot, direction);
    const basis = viewBasis(direction);
    const arcs = knot.components.flatMap((_, component) => componentArcs(knot, crossings, component, basis, gap));
    return {crossings, arcs};
}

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

function cutLength(clears, sign, limit) {
    let length = 0;
    while (length < limit && !clears(sign * length)) length += CUT_STEP;
    return Math.min(length, limit);
}

/** Función que dice si la hebra de abajo, a `offset` del cruce, ya se separó de la de arriba. */
function clearanceTest(knot, {over, under, underComponent}, {right, up}, gap) {
    const {positions: p, next} = knot;
    const {start, count} = knot.components[underComponent];
    const plane = (vertex, fraction) => {
        const a = 3 * vertex, b = 3 * next[vertex];
        const at = [0, 1, 2].map((c) => p[a + c] + fraction * (p[b + c] - p[a + c]));
        return [dot(at, right), dot(at, up)];
    };
    const edge = Math.floor(over);
    const [ax, ay] = plane(edge, 0), [bx, by] = plane(edge, 1);
    const length = Math.hypot(bx - ax, by - ay) || 1;
    const nx = (ay - by) / length, ny = (bx - ax) / length;
    return (offset) => {
        const at = (((under - start + offset) % count) + count) % count, vertex = Math.floor(at);
        const [x, y] = plane(start + vertex, at - vertex);
        return Math.abs((x - ax) * nx + (y - ay) * ny) >= gap;
    };
}

function dot(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
