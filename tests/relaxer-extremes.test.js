/** Con los controles de «Movimiento» en sus extremos, el nudo tampoco cambia. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Relaxer, Repulsion} from '../src/core/dynamics/relaxer.js';
import {buildKnot, CATALOG} from '../src/core/knots/catalog.js';
import {alexanderPolynomial} from '../src/core/topology/alexander.js';
import {random} from './helpers.js';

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
