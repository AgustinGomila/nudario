/** El Prusik que resbala: lo frena la traba de abajo. Aparte de los demás, para que corran a la vez. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildPractical, PracticalKnot, PrusikBar} from '../src/core/rope/practical-knots.js';
import {MAX_LOAD, Outcome, Trial} from '../src/core/rope/trial.js';

const GROUP = 70;
const {[PrusikBar.BOTTOM]: BOTTOM} = buildPractical(PracticalKnot.PRUSIK).bars;

/** Avanza de a cuadros, como la página. */
function advance(trial, frames) {
    for (let k = 0; k < frames; k++) trial.advance(GROUP);
}

for (const [friction, load, least, most] of [
    [0, MAX_LOAD, 0.95, 1], [0, 5, 0.95, 1], [0.1, MAX_LOAD, 0.2, 0.95], [0.1, 10, 0.2, 0.95],
]) {
    test(`con fricción ${friction} y carga ${load} resbala hasta la traba de abajo, que lo sostiene`, () => {
        const trial = new Trial(PracticalKnot.PRUSIK, {friction, load});
        advance(trial, 400);
        // La segunda vez, después de subirlo con la mano
        for (let k = 0; k < 2; k++) {
            assert.equal(trial.outcome, Outcome.STOPPED);
            if (k === 0) assert.ok(trial.barShare > least && trial.barShare <= most, `sostiene ${trial.barShare}`);
            assert.ok(trial.rope.heightAtPost > BOTTOM.height, 'no la pasa');
            assert.ok(trial.rope.deepest < 0.1);
            trial.held = false;
            advance(trial, 400);
            assert.equal(trial.outcome, Outcome.SLIDES);
            trial.held = true;
            advance(trial, 450);
        }
    });
}
