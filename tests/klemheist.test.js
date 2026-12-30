/** El Klemheist: como el Prusik, se traba con carga y corre sin ella. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PracticalKnot} from '../src/core/rope/practical-knots.js';
import {MAX_LOAD, Outcome, Trial} from '../src/core/rope/trial.js';

const GROUP = 70;

/** Avanza de a cuadros, como la página. */
function advance(trial, frames) {
    for (let k = 0; k < frames; k++) trial.advance(GROUP);
}

for (const [friction, load] of [[0.2, 20], [0.38, 20], [0.38, MAX_LOAD]]) {
    test(`se traba, sube sin carga y se vuelve a trabar, con fricción ${friction} y carga ${load}`, () => {
        const trial = new Trial(PracticalKnot.KLEMHEIST, {friction, load});
        advance(trial, 200);
        for (let k = 0; k < 3; k++) {
            const from = trial.rope.heightAtPost;
            assert.equal(trial.outcome, Outcome.HOLDS, `carga ${k + 1}`);
            trial.held = false;
            advance(trial, 450);
            assert.ok([Outcome.SLIDES, Outcome.BLOCKED].includes(trial.outcome), trial.outcome);
            if (k === 0) assert.ok(trial.rope.heightAtPost - from > 4, `sube desde ${from}`);
            trial.held = true;
            advance(trial, 300);
        }
        assert.equal(trial.outcome, Outcome.HOLDS);
        assert.ok(trial.rope.deepest < 0.05);
    });
}

test('sin fricción resbala hasta la traba de abajo', () => {
    const trial = new Trial(PracticalKnot.KLEMHEIST, {friction: 0, load: 20});
    advance(trial, 400);
    assert.equal(trial.outcome, Outcome.STOPPED);
    assert.ok(trial.barShare > 0.95);
});
