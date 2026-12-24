import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Relaxer, Repulsion} from '../src/core/dynamics/relaxer.js';
import {segmentDistance} from '../src/core/geometry/segments.js';
import {buildKnot, CATALOG, catalogEntry} from '../src/core/knots/catalog.js';
import {Knot} from '../src/core/knots/knot.js';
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
            relaxer.pull = {
                vertex: Math.floor(next() * knot.vertexCount),
                target: [0, 1, 2].map(() => 120 * (next() - 0.5))
            };
            for (let k = 0; k < 120; k++) relaxer.step();
            assert.deepEqual(alexanderPolynomial(knot), entry.alexander, `tirón ${pull}`);
        }
        assert.ok(knot.positions.every(Number.isFinite));
    });
}

/** Los extremos de los controles de «Movimiento». */
const EXTREMES = [
    {repulsionStrength: 4}, {repulsionStrength: 0.2}, {inertia: 0.98}, {inertia: 0.5}, {shake: 0.12},
    {repulsionStrength: 4, inertia: 0.98, shake: 0.12}, {wave: {amplitude: 3, length: 8, period: 20, pulses: 4}},
    {inertia: 0.98, wave: {amplitude: 3, length: 40, period: 20, pulses: 4}},
];
for (const entry of CATALOG) {
    test(`con otra intensidad, otra inercia o agitado, tampoco cambia el nudo: ${entry.id}`, () => {
        for (const options of EXTREMES) {
            const knot = buildKnot(entry), next = random(entry.vertices);
            const relaxer = Object.assign(new Relaxer(knot), options, {diameter: 0.72, random: next});
            for (let pull = 0; pull < 4; pull++) {
                relaxer.repulsion = Object.values(Repulsion)[pull % 2];
                relaxer.pull = pull < 2 ? null : {
                    vertex: Math.floor(next() * knot.vertexCount), target: [0, 1, 2].map(() => 120 * (next() - 0.5)),
                };
                for (let k = 0; k < 300; k++) relaxer.step();
            }
            assert.deepEqual(alexanderPolynomial(knot), entry.alexander, JSON.stringify(options));
            assert.ok(knot.positions.every(Number.isFinite));
        }
    });
}

test('la inercia ayuda a desenredar, y sin agitar todo se repite igual', () => {
    const radiusWith = (options) => {
        const knot = buildKnot(catalogEntry('tangledCircle')), relaxer = Object.assign(new Relaxer(knot), options);
        for (let k = 0; k < 4000; k++) relaxer.step();
        return knot.radius();
    };
    assert.ok(radiusWith({inertia: 0.98}) > 1.2 * radiusWith({}));
    assert.equal(radiusWith({}), radiusWith({repulsionStrength: 1, shake: 0}));
});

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

test('dos hebras apretadas no quedan pegadas: se separan al soltarlas', () => {
    // El trébol con estos tirones, y el seis tres solo, quedaban a 1e-4 para siempre
    const knot = buildKnot(catalogEntry('trefoil')), next = random(104);
    const relaxer = relax(knot, 600);
    let closest = Infinity;
    for (let pull = 0; pull < 14; pull++) {
        const vertex = Math.floor(next() * knot.vertexCount), from = knot.positions.slice(3 * vertex, 3 * vertex + 3);
        const shift = [0, 1, 2].map(() => 70 * (next() - 0.5));
        for (let k = 1; k <= 240; k++) {
            relaxer.pull = {vertex, target: shift.map((v, c) => from[c] + v * Math.min(1, k / 120))};
            relaxer.step();
            closest = Math.min(closest, relaxer.clearance);
        }
        relaxer.pull = null;
        relaxer.rest();
    }
    assert.ok(closest > 0.2, `llegaron a ${closest}`);
    for (let k = 0; k < 1000; k++) relaxer.step();
    assert.ok(relaxer.clearance > 0.6, `quedaron a ${relaxer.clearance}`);

    const sixThree = buildKnot(catalogEntry('sixThree'));
    assert.ok(relax(sixThree, 5000, Repulsion.FAR).clearance > 0.6);
    assert.deepEqual(alexanderPolynomial(sixThree), catalogEntry('sixThree').alexander);
});

/** Distancia entre las hebras más cercanas, sin contar los lados que siguen en la misma vuelta. */
function strandDistance({positions, vertexCount, next, componentOf, components}, diameter) {
    const turn = Math.ceil(Math.PI / 2 * diameter) + 2;
    let smallest = Infinity;
    for (let i = 0; i < vertexCount; i++) {
        for (let j = i + 1; j < vertexCount; j++) {
            const {count} = components[componentOf[i]];
            if (componentOf[i] === componentOf[j] && Math.min(j - i, count - j + i) < turn) continue;
            smallest = Math.min(smallest, segmentDistance(positions, i, next[i], j, next[j]));
        }
    }
    return smallest;
}

for (const diameter of [0.72, 2, 3]) {
    test(`al tirar de una cuerda de ${diameter} lados de grosor, sus hebras no se meten una en la otra`, () => {
        for (const id of ['tangledCircle', 'sixThree', 'borromean']) {
            for (const repulsion of [null, ...Object.values(Repulsion)]) {
                const entry = catalogEntry(id), knot = buildKnot(entry), next = random(7);
                const relaxer = relax(knot, 0, repulsion);
                relaxer.diameter = diameter;
                for (let k = 0; k < 200; k++) relaxer.step();
                for (let pull = 0; pull < 3; pull++) {
                    const vertex = Math.floor(next() * knot.vertexCount);
                    const target = [0, 1, 2].map((c) => knot.positions[3 * vertex + c] + 40 * (next() - 0.5));
                    relaxer.pull = {vertex, target};
                    for (let k = 1; k <= 300; k++) {
                        relaxer.step();
                        if (k % 20) continue;
                        const distance = strandDistance(knot, diameter);
                        assert.ok(distance > 0.93 * diameter, `${id}, ${repulsion}: ${distance}`);
                    }
                }
                assert.deepEqual(alexanderPolynomial(knot), entry.alexander, id);
            }
        }
    });
}

test('dos hebras casi en contacto pueden alejarse', () => {
    // Dos anillos paralelos a una distancia menor que cualquier margen
    const ring = (z) => Array.from({length: 40}, (_, i) => [Math.cos(i * Math.PI / 20), Math.sin(i * Math.PI / 20), z]);
    const knot = Knot.fromCurves([ring(0), ring(1e-6)], 80), relaxer = new Relaxer(knot);
    for (let k = 0; k < 300; k++) relaxer.step();
    assert.ok(relaxer.clearance > 0.7, `quedaron a ${relaxer.clearance}`);
});
