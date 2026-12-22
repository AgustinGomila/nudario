import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Relaxer, Repulsion} from '../src/core/dynamics/relaxer.js';
import {CATALOG, buildKnot, catalogEntry} from '../src/core/knots/catalog.js';
import {alexanderPolynomial} from '../src/core/topology/alexander.js';
import {random} from './helpers.js';

function relax(knot, steps, repulsion = Repulsion.NEAR) {
    const relaxer = new Relaxer(knot);
    relaxer.repulsion = repulsion;
    for (let k = 0; k < steps; k++) relaxer.step();
    return relaxer;
}

for (const entry of CATALOG) {
    for (const repulsion of Object.values(Repulsion)) {
        test(`relajar no cambia el nudo: ${entry.id}, ${repulsion}`, () => {
            const knot = buildKnot(entry);
            relax(knot, 3000, repulsion);
            assert.deepEqual(alexanderPolynomial(knot), entry.alexander);
        });
    }

    // Tirones mucho más lejos de lo que da la cuerda: es el caso que más aprieta las hebras
    test(`tirar con violencia no cambia el nudo: ${entry.id}`, () => {
        const knot = buildKnot(entry), relaxer = new Relaxer(knot), next = random(entry.vertices);
        for (let pull = 0; pull < 25; pull++) {
            relaxer.repulsion = [null, ...Object.values(Repulsion)][pull % 3];
            relaxer.pull = {vertex: Math.floor(next() * knot.vertexCount), target: [0, 1, 2].map(() => 120 * (next() - 0.5))};
            for (let k = 0; k < 120; k++) relaxer.step();
            assert.deepEqual(alexanderPolynomial(knot), entry.alexander, `tirón ${pull}`);
        }
        assert.ok(knot.positions.every(Number.isFinite));
    });
}

test('la relajación converge y casi no estira la cuerda', () => {
    const knot = buildKnot(catalogEntry('trefoil'));
    const relaxer = relax(knot, 4000);
    assert.ok(relaxer.lastMovement < 1e-5, `se mueve ${relaxer.lastMovement}`);
    assert.ok(Math.abs(knot.length() / knot.vertexCount - 1) < 0.08);
});

test('la repulsión lejana abre el círculo enredado', () => {
    const knot = buildKnot(catalogEntry('tangledCircle'));
    relax(knot, 6000, Repulsion.FAR);
    const circle = knot.length() / (2 * Math.PI);
    assert.ok(knot.radius() < 1.25 * circle && knot.radius() > 0.9 * circle);
});
