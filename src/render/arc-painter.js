/**
 * ArcPainter — Elige con qué coloreo mostrar un diagrama que cambia cuadro a cuadro.
 *
 * Al moverse el nudo los arcos aparecen, desaparecen y se renumeran. Para que los colores no
 * salten recuerda el de cada vértice y elige el coloreo que más se parece al anterior.
 */

import {wrap} from '../core/geometry/curves.js';
import {threeColorings, usesOneColor} from '../core/topology/coloring.js';

const UNPAINTED = -1;

export class ArcPainter {
    constructor() {
        this._knot = null;
        this._vertexColors = new Int8Array(0);
    }

    /**
     * @param {import('../core/knots/knot.js').Knot} knot
     * @param {ReturnType<import('../core/topology/diagram.js').buildDiagram>} diagram
     * @returns {number[]|null} color de cada arco, o null si solo se puede con un color
     */
    paint(knot, {crossings, arcs}) {
        if (knot !== this._knot) {
            this._knot = knot;
            this._vertexColors = new Int8Array(knot.vertexCount).fill(UNPAINTED);
        }
        const vertices = arcs.map((arc) => arcVertices(knot, arc));
        let best = null, bestMatches = -1;
        for (const coloring of threeColorings(knot, crossings)) {
            if (usesOneColor(coloring)) continue;
            let matches = 0;
            vertices.forEach((own, arc) => {
                for (const i of own) if (this._vertexColors[i] === coloring[arc]) matches++;
            });
            if (matches > bestMatches) [best, bestMatches] = [coloring, matches];
        }
        if (best) {
            vertices.forEach((own, arc) => {
                for (const i of own) this._vertexColors[i] = best[arc];
            });
        }
        return best;
    }
}

/**
 * Vértices del nudo que quedan dentro de un arco.
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {import('../core/topology/diagram.js').Arc} arc
 */
function arcVertices(knot, {component, from, to}) {
    const {start, count} = knot.components[component], vertices = [];
    for (let at = Math.ceil(from); at <= to && vertices.length < count; at++) {
        vertices.push(start + wrap(at, count));
    }
    return vertices;
}
