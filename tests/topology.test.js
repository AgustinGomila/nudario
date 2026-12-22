import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildKnot, CATALOG, catalogEntry} from '../src/core/knots/catalog.js';
import {closedBraid, torus} from '../src/core/knots/generators.js';
import {Knot} from '../src/core/knots/knot.js';
import {alexanderPolynomial, knotDeterminant} from '../src/core/topology/alexander.js';
import {findCrossings, linkingNumber} from '../src/core/topology/crossings.js';

for (const entry of CATALOG) {
    test(`catálogo: ${entry.id} tiene el polinomio de Alexander publicado`, () => {
        assert.deepEqual(alexanderPolynomial(buildKnot(entry)), entry.alexander);
    });
}

test('dos generadores distintos del mismo nudo dan el mismo polinomio', () => {
    const fromTorus = Knot.fromCurves(torus(2, 7), 200);
    const fromBraid = Knot.fromCurves(closedBraid(2, Array(7).fill(1)), 200);
    assert.deepEqual(alexanderPolynomial(fromTorus), [1, -1, 1, -1, 1, -1, 1]);
    assert.deepEqual(alexanderPolynomial(fromBraid), alexanderPolynomial(fromTorus));
});

test('anillos separados: polinomio cero', () => {
    const ring = (x) => Array.from({length: 40}, (_, i) =>
        [x + Math.cos(i * Math.PI / 20), Math.sin(i * Math.PI / 20), 0]);
    assert.deepEqual(alexanderPolynomial(Knot.fromCurves([ring(0), ring(5)], 80)), []);
});

test('determinante: trébol 3, ocho 5', () => {
    assert.equal(knotDeterminant([1, -1, 1]), 3);
    assert.equal(knotDeterminant([1, -3, 1]), 5);
});

test('número de enlace: 1 en Hopf y 0 en Whitehead y Borromeo, desde cualquier lado', () => {
    for (const [id, expected] of [['hopf', 1], ['whitehead', 0], ['borromean', 0]]) {
        const knot = buildKnot(catalogEntry(id));
        for (const direction of [[0.01, 0.02, 1], [1, 0.3, 0.2], [0.4, 0.8, -0.5]]) {
            const crossings = findCrossings(knot, direction);
            for (let a = 0; a < knot.components.length; a++) {
                for (let b = a + 1; b < knot.components.length; b++) {
                    assert.equal(Math.abs(linkingNumber(crossings, a, b)), expected, id);
                }
            }
        }
    }
});
