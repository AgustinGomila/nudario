/** El Prusik: se traba con carga y corre sin ella. Aparte de los demás nudos prácticos, para que corran a la vez. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildPractical, PracticalKnot} from '../src/core/rope/practical-knots.js';
import {Rope} from '../src/core/rope/rope.js';
import {Outcome, Trial} from '../src/core/rope/trial.js';

const GROUP = 70, LOAD = 20;
const {bar: BAR} = buildPractical(PracticalKnot.PRUSIK);

/** La altura del punto más alto de la cuerda. */
const highest = ({positions}) => Math.max(...positions.filter((_, a) => a % 3 === 2));

/** Si algún lado cruza por encima de la traba. Una vuelta floja puede asomar a su costado sin haberla pasado. */
function passesOver({positions: p, count}) {
    const {height, half, way: [x, y]} = BAR, side = (i) => p[3 * i + 1] * x - p[3 * i] * y;
    for (let i = 0; i + 1 < count; i++) {
        const along = p[3 * i] * x + p[3 * i + 1] * y;
        if (side(i) * side(i + 1) <= 0 && p[3 * i + 2] > height && Math.abs(along) < half) return true;
    }
    return false;
}

/** Avanza de a cuadros, como la página. */
function advance(trial, frames) {
    for (let k = 0; k < frames; k++) trial.advance(GROUP);
}

for (const friction of [0.2, 0.38, 0.6]) {
    test(`el Prusik se traba con carga, sube sin ella y se vuelve a trabar, con fricción ${friction}`, () => {
        const trial = new Trial(PracticalKnot.PRUSIK, {friction, load: LOAD});
        advance(trial, 150);
        const outcomes = [];
        while (outcomes.at(-1) !== Outcome.BLOCKED && outcomes.length < 4) {
            const from = trial.rope.heightAtPost;
            assert.equal(trial.outcome, Outcome.HOLDS);
            trial.held = false;
            advance(trial, 400);
            outcomes.push(trial.outcome);
            assert.ok(trial.rope.heightAtPost - from > 4, `sube desde ${from} hasta ${trial.rope.heightAtPost}`);
            assert.ok(!passesOver(trial.rope), 'ninguna vuelta pasa la traba');
            // Después de chocar también aguanta: por la fricción, y no por la traba
            trial.held = true;
            advance(trial, 300);
            assert.equal(trial.outcome, Outcome.HOLDS);
            assert.ok(trial.rope.heightAtPost > from + 2, `se traba en ${trial.rope.heightAtPost}`);
        }
        assert.equal(outcomes[0], Outcome.SLIDES);
        assert.equal(outcomes.at(-1), Outcome.BLOCKED);
        assert.ok(trial.rope.deepest < 0.05);
    });
}

test('sin la traba, la mano lo seguiría subiendo', () => {
    const trial = new Trial(PracticalKnot.PRUSIK, {friction: 0.2, load: LOAD});
    trial.rope = new Rope(buildPractical(PracticalKnot.PRUSIK).strands, {post: trial.post, friction: 0.2});
    for (let k = 0; k < 4 && highest(trial.rope) < BAR.height + 2; k++) {
        trial.held = true;
        advance(trial, 1);
        trial.held = false;
        advance(trial, 250);
    }
    assert.ok(highest(trial.rope) > BAR.height + 2 && passesOver(trial.rope));
});

test('con una cuerda muy resbalosa, el Prusik se sale por abajo', () => {
    const trial = new Trial(PracticalKnot.PRUSIK, {friction: 0.04, load: LOAD});
    advance(trial, 480);
    assert.equal(trial.outcome, Outcome.LOOSE);
});
