/** Dar tumbos: gira a la velocidad pedida y termina mostrando todas las caras. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {rotateVectors} from '../src/core/geometry/rotation.js';
import {Tumble} from '../src/core/geometry/tumble.js';
import {dot, unit} from '../src/core/geometry/vectors.js';

const STEP = 0.05, TURN = 2 * Math.PI;
/** Direcciones repartidas por la esfera. */
const SIDES = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => [x, y, z])))
    .filter((v) => v.some(Boolean)).map(unit);

/** Lo más de frente que se vio cada lado, como coseno. @param {(angle: number) => number[]} axisOf */
function seen(axisOf, eye, turns) {
    const sides = Float64Array.from(SIDES.flat()), best = SIDES.map(() => -1);
    for (let turned = 0; turned < turns * TURN; turned += STEP) {
        rotateVectors(sides, axisOf(STEP), STEP);
        SIDES.forEach((_, k) => {
            best[k] = Math.max(best[k], dot(sides.subarray(3 * k, 3 * k + 3), eye));
        });
    }
    return Math.min(...best);
}

test('muestra todas las caras, con cualquier eje y desde cualquier lado', () => {
    const eyes = [[0, 0, 1], [0, 1, 0], [1, 1, 1.4]].map(unit);
    for (const axis of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, 1, 1]].map(unit)) {
        for (const eye of eyes) {
            const tumble = new Tumble();
            assert.ok(seen((angle) => tumble.turn(axis, angle), eye, 20) > Math.cos(Math.PI / 6), `${axis} ${eye}`);
        }
        assert.ok(seen(() => axis, eyes[2], 20) < Math.cos(Math.PI / 6), 'girando parejo, no');
    }
});

test('el eje es siempre unitario y cambia de a poco', () => {
    const tumble = new Tumble();
    let last = tumble.turn([0, 1, 0], STEP);
    assert.ok(dot(last, [0, 1, 0]) > 0.9, 'empieza cerca del elegido');
    // Lo más que se aparta el eje, en radianes por cada uno que gira el cuerpo
    const most = 1.7;
    for (let k = 0; k < 2000; k++) {
        const now = tumble.turn([0, 1, 0], STEP);
        assert.ok(Math.abs(Math.hypot(...now) - 1) < 1e-12 && dot(now, last) > Math.cos(most * STEP));
        last = now;
    }
});
