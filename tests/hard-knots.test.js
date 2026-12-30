/** El constrictor y el doble pescador: que estén bien atados, y lo que la página dice de ellos. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildKnot} from '../src/core/knots/catalog.js';
import {findEntry} from '../src/core/knots/entries.js';
import {Knot} from '../src/core/knots/knot.js';
import {buildPractical, PracticalKnot} from '../src/core/rope/practical-knots.js';
import {HAND, Outcome, Trial} from '../src/core/rope/trial.js';
import {simplestView} from '../src/core/topology/crossings.js';
import {jonesPolynomial} from '../src/core/topology/jones.js';
import {LOAD, release} from './rope-trial.js';

const {SHEET, FISHERMAN, CLOVE, CONSTRICTOR} = PracticalKnot;

test('el doble pescador aguanta con menos fricción que la vuelta de escota, y sus dos nudos se juntan', () => {
    const {trial, outcome} = release(FISHERMAN, 0.12), start = new Trial(FISHERMAN, {friction: 0.12, load: LOAD});
    assert.equal(outcome, Outcome.HOLDS);
    assert.ok(trial.rope.tip(2)[0] - start.rope.tip(2)[0] > 15);
    assert.equal(release(SHEET, 0.12).outcome, Outcome.LOOSE);
});

test('el constrictor se aprieta de las dos puntas: así aguanta también la carga mayor', () => {
    assert.equal(new Trial(CONSTRICTOR, {friction: 0.38, load: LOAD}).hand, LOAD);
    assert.equal(new Trial(CLOVE, {friction: 0.38, load: LOAD}).hand, HAND);
    assert.equal(release(CONSTRICTOR, 0.38, 40).outcome, Outcome.HOLDS);
    assert.equal(release(CONSTRICTOR, 0.38).outcome, Outcome.HOLDS);
    assert.equal(release(CONSTRICTOR, 0.14).outcome, Outcome.LOOSE);
});

test('sin el poste, el constrictor es un nudo simple; cada cuerda del doble pescador es el doble', () => {
    const jones = (knot) => {
        const {coefficients, lowest} = jonesPolynomial(knot, simplestView(knot).crossings);
        return [coefficients.join(), lowest].join(' desde ');
    };
    // Por dónde se unen las puntas: lejos del nudo
    const atPost = [[-60, 40, 0], [-60, -40, 0]], above = [[60, 60, 0], [-60, 60, 0]];
    for (const [id, far, closed] of [
        [CONSTRICTOR, atPost, 'trefoil'], [CLOVE, atPost, 'tangledCircle'], [FISHERMAN, above, 'knot-5-1'],
    ]) {
        const knot = Knot.fromCurves([[...buildPractical(id).strands[0], ...far]], 500);
        const expected = buildKnot(findEntry(closed));
        assert.ok([expected, expected.mirrored()].map(jones).includes(jones(knot)), id);
    }
});
