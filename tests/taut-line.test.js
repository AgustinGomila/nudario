/** El tensor: se agarra con carga, corre sin ella, y se vuelve a agarrar. Aparte, para que corra a la vez que otros. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {POST_RADIUS, PracticalKnot} from '../src/core/rope/practical-knots.js';
import {Outcome, Trial} from '../src/core/rope/trial.js';

const GROUP = 70, LOAD = 20;

/** Avanza de a cuadros, como la página. */
function advance(trial, frames) {
    for (let k = 0; k < frames; k++) trial.advance(GROUP);
}

for (const friction of [0.38, 0.6]) {
    test(`el tensor se agarra lejos del poste, y se lo corre para los dos lados, con fricción ${friction}`, () => {
        const trial = new Trial(PracticalKnot.TAUT_LINE, {friction, load: LOAD}), ways = new Set();
        advance(trial, 20);
        assert.equal(trial.outcome, Outcome.HELD, 'la mano lo ajusta');
        advance(trial, 180);
        for (let k = 0; k < 4; k++) {
            assert.equal(trial.outcome, Outcome.HOLDS, `carga ${k + 1}`);
            assert.equal(trial.rope.pulls[1], null, 'nadie sostiene la cola');
            const from = trial.rope.hitchPlace;
            assert.ok(from < -POST_RADIUS - 4, `no se apoya en el poste: ${from}`);
            trial.held = false;
            advance(trial, 330);
            assert.equal(trial.outcome, Outcome.SLIDES);
            const moved = trial.rope.hitchPlace - from;
            assert.ok(Math.abs(moved) > 2, `se mueve ${moved}`);
            ways.add(Math.sign(moved));
            trial.held = true;
            advance(trial, 250);
        }
        assert.equal(ways.size, 2);
        assert.ok(trial.rope.deepest < 0.05);
    });
}

test('con una cuerda resbalosa el tensor no se agarra', () => {
    const trial = new Trial(PracticalKnot.TAUT_LINE, {friction: 0.1, load: LOAD});
    advance(trial, 600);
    assert.equal(trial.outcome, Outcome.LOOSE);
});
