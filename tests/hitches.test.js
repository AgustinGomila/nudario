/** La presilla de alondra, y la vuelta redonda con dos cotes: lo que la página dice de ellas. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildPractical, POST_RADIUS, PracticalKnot} from '../src/core/rope/practical-knots.js';
import {Outcome} from '../src/core/rope/trial.js';
import {release} from './rope-trial.js';

const {CLOVE, COW, HALF_HITCHES} = PracticalKnot;

test('cargada de una sola punta, la presilla necesita más fricción que el ballestrinque', () => {
    assert.equal(release(COW, 0.38).outcome, Outcome.LOOSE);
    assert.equal(release(CLOVE, 0.38).outcome, Outcome.HOLDS);
    assert.equal(release(COW, 0.5).outcome, Outcome.HOLDS);
});

test('las dos vueltas de la presilla van para lados opuestos', () => {
    const {strands: [strand]} = buildPractical(COW);
    const turned = strand.slice(1).reduce((sum, [u, v], i) => {
        const [x, y] = strand[i];
        return sum + Math.atan2(x * v - y * u, x * u + y * v);
    }, 0);
    assert.ok(Math.abs(turned) < 0.1, `gira ${turned}`);
});

test('la vuelta redonda y dos cotes aguanta, y a los cotes les llega poca carga', () => {
    const {trial: {rope}, before, outcome} = release(HALF_HITCHES, 0.38), {positions: p, count, tension} = rope;
    assert.deepEqual([before, outcome], [Outcome.HELD, Outcome.HOLDS]);
    const atPost = Array.from({length: count}, (_, i) => i)
        .filter((i) => Math.hypot(p[3 * i], p[3 * i + 1]) < POST_RADIUS + 1.2);
    assert.ok(tension[atPost.at(-1) + 3] < 0.2 * tension[2], `${tension[atPost.at(-1) + 3]} de ${tension[2]}`);
});

test('con una cuerda resbalosa, los dos cotes también se sueltan', () => {
    assert.equal(release(HALF_HITCHES, 0.1).outcome, Outcome.LOOSE);
});
