import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Relaxer} from '../src/core/dynamics/relaxer.js';
import {buildKnot, CATALOG, catalogEntry} from '../src/core/knots/catalog.js';
import {Knot} from '../src/core/knots/knot.js';
import {alexanderPolynomial, knotDeterminant} from '../src/core/topology/alexander.js';
import {threeColorings, usesOneColor} from '../src/core/topology/coloring.js';
import {arcRelations, buildDiagram} from '../src/core/topology/diagram.js';
import {ArcPainter} from '../src/render/arc-painter.js';

const DIRECTIONS = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-0.4, 0.8, 0.5]];
/** Cuántos coloreos tienen los que se pueden colorear; los demás, solo los tres de un color. */
const COLORABLE = {trefoil: 9, stevedore: 9, torus34: 9, brunnianChain: 9};

/** Si la posición `at` cae dentro de un arco. */
const covers = ({from, to}, at, count) => [at - count, at, at + count].some((v) => v >= from && v <= to);

test('solo se colorean el trébol, el estibador, el 8₁₉ y la cadena brunniana, desde cualquier lado', () => {
    for (const entry of CATALOG) {
        const knot = buildKnot(entry);
        const expected = COLORABLE[entry.id] ?? 3;
        assert.equal(knotDeterminant(alexanderPolynomial(knot)) % 3 === 0, expected > 3, entry.id);
        for (const direction of DIRECTIONS) {
            const {crossings} = buildDiagram(knot, direction, 1);
            assert.equal(threeColorings(knot, crossings).length, expected, `${entry.id} ${direction}`);
        }
    }
});

test('cada coloreo cumple la regla en los arcos que se dibujan', () => {
    for (const entry of CATALOG) {
        const knot = buildKnot(entry);
        for (const direction of DIRECTIONS) {
            const {crossings, arcs} = buildDiagram(knot, direction, 0.01);
            const {relations, arcCount} = arcRelations(knot, crossings);
            assert.equal(arcCount, arcs.length);
            const colorings = threeColorings(knot, crossings);
            crossings.forEach((crossing, k) => {
                const {over, incoming, outgoing} = relations[k];
                const top = knot.components[crossing.overComponent], bottom = knot.components[crossing.underComponent];
                // La numeración coincide con la del dibujo: se comprueba con las posiciones
                assert.equal(arcs[over].component, crossing.overComponent);
                assert.ok(covers(arcs[over], crossing.over - top.start, top.count), entry.id);
                const at = crossing.under - bottom.start;
                const near = (v) => Math.abs(((v - at + 1.5 * bottom.count) % bottom.count) - bottom.count / 2) < 1;
                assert.ok(near(arcs[incoming].to) && near(arcs[outgoing].from), entry.id);
                for (const coloring of colorings) {
                    const colors = new Set([over, incoming, outgoing].map((arc) => coloring[arc]));
                    assert.notEqual(colors.size, 2, entry.id);
                }
            });
        }
    }
});

test('dos anillos sueltos se colorean cada uno a gusto', () => {
    const ring = (x) => Array.from({length: 40}, (_, i) =>
        [x + Math.cos(i * Math.PI / 20), Math.sin(i * Math.PI / 20), 0]);
    const colorings = threeColorings(Knot.fromCurves([ring(0), ring(5)], 80), []);
    assert.equal(colorings.length, 9);
    assert.equal(colorings.filter(usesOneColor).length, 3);
});

test('los colores no saltan mientras el nudo se mueve', () => {
    for (const id of Object.keys(COLORABLE)) {
        const knot = buildKnot(catalogEntry(id)), relaxer = new Relaxer(knot);
        const painters = DIRECTIONS.map(() => new ArcPainter()), previous = [];
        for (let k = 0; k < 400; k++) {
            relaxer.step();
            DIRECTIONS.forEach((direction, d) => {
                const diagram = buildDiagram(knot, direction, 1), coloring = painters[d].paint(knot, diagram);
                assert.ok(coloring && !usesOneColor(coloring), id);
                const colors = new Array(knot.vertexCount).fill(null);
                diagram.arcs.forEach(({from, to}, arc) => {
                    for (let at = Math.ceil(from); at <= to; at++) colors[at % knot.vertexCount] = coloring[arc];
                });
                const changed = colors.filter((c, i) => c !== null && (previous[d]?.[i] ?? c) !== c).length;
                assert.ok(changed < 0.25 * knot.vertexCount, `${id}, paso ${k}: ${changed}`);
                previous[d] = colors;
            });
        }
    }
});

test('sin coloreo posible, el pintor no pinta', () => {
    const knot = buildKnot(catalogEntry('figureEight'));
    assert.equal(new ArcPainter().paint(knot, buildDiagram(knot, [0, 0, 1], 1)), null);
});
