/** El Prusik: se traba con carga y corre sin ella. Aparte de los demás nudos prácticos, para que corran a la vez. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PracticalKnot} from '../src/core/rope/practical-knots.js';
import {Outcome, Trial} from '../src/core/rope/trial.js';

const GROUP = 70, LOAD = 20;

/** Avanza de a cuadros, como la página. */
function advance(trial, frames) {
    for (let k = 0; k < frames; k++) trial.advance(GROUP);
}

for (const friction of [0.2, 0.38, 0.6]) {
    test(`el Prusik se traba con carga, sube sin ella y se vuelve a trabar, con fricción ${friction}`, () => {
        const trial = new Trial(PracticalKnot.PRUSIK, {friction, load: LOAD});
        advance(trial, 150);
        for (let k = 0; k < 2; k++) {
            const from = trial.rope.heightAtPost;
            assert.equal(trial.outcome, Outcome.HOLDS);
            assert.ok(!trial.isAtTop);
            trial.held = false;
            advance(trial, 300);
            assert.equal(trial.outcome, Outcome.SLIDES);
            const to = trial.rope.heightAtPost;
            assert.ok(to - from > 5, `de ${from} a ${to}`);
            trial.held = true;
            advance(trial, 300);
            assert.ok(Math.abs(trial.rope.heightAtPost - to) < 3, `se traba en ${trial.rope.heightAtPost}`);
        }
        assert.ok(trial.isAtTop && trial.outcome === Outcome.HOLDS && trial.rope.deepest < 0.05);
    });
}

test('con una cuerda muy resbalosa, el Prusik se sale por abajo', () => {
    const trial = new Trial(PracticalKnot.PRUSIK, {friction: 0.04, load: LOAD});
    advance(trial, 480);
    assert.equal(trial.outcome, Outcome.LOOSE);
});
