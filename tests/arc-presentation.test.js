/** La presentación de arcos es del mismo nudo, está bien formada y tiene pocos arcos. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {buildKnot, CATALOG, catalogEntry} from '../src/core/knots/catalog.js';
import {COMPOSITE_KNOTS} from '../src/core/knots/composite-knots.js';
import {ENCYCLOPEDIA} from '../src/core/knots/encyclopedia.js';
import {findEntry} from '../src/core/knots/entries.js';
import {Knot} from '../src/core/knots/knot.js';
import {TORUS_KNOTS} from '../src/core/knots/torus-knots.js';
import {UNLINKS} from '../src/core/knots/unlinks.js';
import {alexanderOf, alexanderPolynomial} from '../src/core/topology/alexander.js';
import {arcPresentation} from '../src/core/topology/arc-presentation.js';
import {linkingNumbers, simplestView} from '../src/core/topology/crossings.js';
import {invariantsOf} from '../src/core/topology/invariants.js';
import {jonesPolynomial} from '../src/core/topology/jones.js';
import {arcPairs} from '../src/ui/arc-figure.js';

/** Vértices por arco al pasarla de vuelta a 3D. */
const VERTICES = 20;
/** En un tórico con más cruces no siempre se encuentra la menor: queda, como mucho, este múltiplo de ella. */
const MOST_CROSSINGS = 24, EXCESS = 1.15;
/** Con más vueltas, la grilla pasada a 3D tiene tantos cruces que el polinomio de Jones tarda demasiado. */
const MOST_TURNS = 12;
const all = [...ENCYCLOPEDIA, ...COMPOSITE_KNOTS, ...TORUS_KNOTS, ...UNLINKS].map((entry) => {
    const knot = buildKnot(entry);
    return {entry, knot, arcs: arcPresentation(knot)};
});

/** La grilla en 3D: las filas abajo y las columnas arriba, una curva por cuerda, en el orden de las del nudo. */
function lift({rows, ropes}) {
    const curves = [], used = new Set();
    for (let start = 0; start < rows.length; start++) {
        if (used.has(start)) continue;
        const curve = [];
        let row = start, [column] = rows[start];
        do {
            used.add(row);
            const from = column;
            column = rows[row].find((end) => end !== from);
            curve.push([from, row, 0], [column, row, 0], [column, row, 1]);
            row = rows.findIndex((ends, k) => k !== row && ends.includes(column));
            curve.push([column, row, 1]);
        } while (row !== start);
        assert.equal(curves[ropes[start]], undefined);
        curves[ropes[start]] = curve;
    }
    return Knot.fromCurves(curves, Math.max(12 * curves.length, VERTICES * rows.length));
}

test('una fila y una columna por lugar, y cada tramo de una sola cuerda', () => {
    for (const {entry, knot, arcs: {rows, ropes}} of all) {
        const n = rows.length, ends = rows.flat().sort((a, b) => a - b);
        assert.deepEqual(ends, Array.from({length: 2 * n}, (_, k) => 1 + Math.floor(k / 2)), entry.id);
        assert.ok(rows.every(([a, b]) => a !== b) && ropes.length === n, entry.id);
        assert.equal(new Set(ropes).size, knot.components.length, entry.id);
    }
});

test('es el mismo nudo', () => {
    for (const {entry, knot, arcs} of all) {
        const lifted = lift(arcs), [before, after] = [knot, lifted].map((k) => {
            const {crossings} = simplestView(k), count = k.components.length;
            if (entry.crossings > MOST_CROSSINGS || entry.torus?.[1] > MOST_TURNS) {
                return count === 1 ? alexanderOf(k, crossings) : linkingNumbers(crossings, count).map(Math.abs);
            }
            const jones = jonesPolynomial(k, crossings);
            // En un enlace, el sentido en que se recorre cada cuerda es casual
            return count === 1 ? [alexanderPolynomial(k), jones]
                : [linkingNumbers(crossings, count).map(Math.abs), jones.coefficients.join()];
        });
        assert.deepEqual(after, before, entry.id);
    }
});

test('tiene tantos arcos como el índice de arcos, donde se lo conoce', () => {
    for (const {entry, knot, arcs: {rows: {length}}} of all) {
        // Etnyre y Honda, Matsuda: en un tórico, p + q
        if (entry.torus) {
            const least = entry.torus[0] + entry.torus[1], excess = entry.crossings > MOST_CROSSINGS ? EXCESS : 1;
            assert.ok(length >= least && length <= excess * least, entry.id);
        }
        // Bae y Park; Jin y Park
        else if (entry.crossings === 0) assert.equal(length, 2 * entry.components, entry.id);
        else if (invariantsOf(knot, entry).alternating) assert.equal(length, entry.crossings + 2, entry.id);
        else assert.ok(length <= entry.crossings, entry.id);
    }
});

test('también con una trama céltica grande, que es alternante', () => {
    const {length} = arcPresentation(buildKnot(findEntry(`celtic-panel-6x4-${'0'.repeat(38)}`))).rows;
    assert.equal(length, 40);
});

test('la misma siempre, y escrita como en Knot Atlas', () => {
    const [first, second] = [0, 1].map(() => arcPresentation(buildKnot(catalogEntry('trefoil'))));
    assert.deepEqual(first, second);
    assert.match(arcPairs(first), /^(\([1-5],\u00a0[1-5]\)(, |$)){5}$/);
});

test('la sesión da la del nudo que se ve: no cambia al relajarse, y desatándolo no hay', () => {
    const session = new KnotSession();
    for (const {id} of CATALOG) {
        session.load(id);
        const {arcs} = session.measure();
        session.advance(50, Infinity, () => 0);
        assert.equal(session.measure().arcs, arcs, id);
    }
    session.setUntangling(true);
    assert.equal(session.measure().arcs, null);
    session.setUntangling(false);
    assert.notEqual(session.measure().arcs, null);
});
