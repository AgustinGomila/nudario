/** Las uniones de dos cuerdas: lo que la página dice del ladrón y de la vuelta de escota. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildPractical, PracticalKnot} from '../src/core/rope/practical-knots.js';
import {Outcome, Trial} from '../src/core/rope/trial.js';

const {REEF, THIEF, SHEET} = PracticalKnot;
/** La carga con que se abre la página. */
const LOAD = 20;

/** Lo carga con las colas sostenidas, las suelta, y devuelve la prueba terminada. */
function release(knot, friction) {
    const trial = new Trial(knot, {friction, load: LOAD});
    for (let k = 0; k < 150; k++) trial.advance(70);
    const before = trial.outcome;
    trial.held = false;
    for (let k = 0; k < 480; k++) trial.advance(70);
    assert.ok(trial.rope.positions.every(Number.isFinite) && trial.rope.deepest < 0.05, knot);
    return {trial, before, outcome: trial.outcome};
}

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
