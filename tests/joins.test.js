/** Las uniones de dos cuerdas: que estén bien atadas, y lo que la página dice de ellas. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildPractical, PracticalKnot} from '../src/core/rope/practical-knots.js';
import {Outcome} from '../src/core/rope/trial.js';
import {release} from './rope-trial.js';

const {REEF, GRANNY, THIEF, GRIEF, SHEET} = PracticalKnot;

for (const knot of [THIEF, SHEET]) {
    test(`con la cuerda del comienzo, ${knot} aguanta`, () => {
        const {before, outcome} = release(knot, 0.38);
        assert.deepEqual([before, outcome], [Outcome.HELD, Outcome.HOLDS]);
    });
}

test('con menos fricción se suelta primero el ladrón, y después el llano', () => {
    assert.deepEqual([THIEF, REEF, SHEET].map((knot) => release(knot, 0.3).outcome),
        [Outcome.LOOSE, Outcome.HOLDS, Outcome.HOLDS]);
    assert.deepEqual([REEF, SHEET].map((knot) => release(knot, 0.22).outcome), [Outcome.LOOSE, Outcome.HOLDS]);
});

test('con una cuerda muy resbalosa también se suelta la vuelta de escota', () => {
    assert.equal(release(SHEET, 0.1).outcome, Outcome.LOOSE);
});

test('las colas del ladrón quedan en diagonal, y las del llano, del mismo lado', () => {
    const tails = (knot) => buildPractical(knot).strands.map((strand) => Math.sign(strand.at(-1)[1]));
    const [a, b] = tails(REEF), [c, d] = tails(THIEF);
    assert.equal(a, b);
    assert.equal(c, -d);
});

test('la vuelta de escota no se va para un lado: las fuerzas de las puntas se compensan', () => {
    const {rope} = release(SHEET, 0.38).trial;
    for (let c = 0; c < 3; c++) {
        assert.ok(Math.abs(rope.pulls.reduce((sum, pull) => sum + (pull?.[c] ?? 0), 0)) < 1e-9);
    }
});

test('la abuela ladrona se suelta hasta con la cuerda más áspera, donde aguantan los otros tres', () => {
    assert.equal(release(GRIEF, 0.6).outcome, Outcome.LOOSE);
    for (const knot of [REEF, GRANNY, THIEF]) assert.equal(release(knot, 0.6).outcome, Outcome.HOLDS, knot);
});
