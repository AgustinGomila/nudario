/** El ocho doble: que esté bien atado, y que el lazo no corra. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildKnot} from '../src/core/knots/catalog.js';
import {findEntry} from '../src/core/knots/entries.js';
import {Knot} from '../src/core/knots/knot.js';
import {buildPractical, PracticalKnot} from '../src/core/rope/practical-knots.js';
import {Outcome, Trial} from '../src/core/rope/trial.js';
import {simplestView} from '../src/core/topology/crossings.js';
import {jonesPolynomial} from '../src/core/topology/jones.js';
import {LOAD, release} from './rope-trial.js';

const {EIGHT_LOOP} = PracticalKnot;

const jones = (knot) => {
    const {coefficients, lowest} = jonesPolynomial(knot, simplestView(knot).crossings);
    return [coefficients.join(), lowest].join(' desde ');
};
/** El polinomio de un nudo cerrado del catálogo, y el de su imagen en el espejo. */
const jonesOf = (id) => {
    const knot = buildKnot(findEntry(id));
    return [knot, knot.mirrored()].map(jones);
};

test('la ida y la vuelta son el mismo ocho', () => {
    const {strands: [strand]} = buildPractical(EIGHT_LOOP), far = 60;
    const post = strand.reduce((best, [x], i) => (x > strand[best][0] ? i : best), 0);
    for (const half of [strand.slice(0, post), strand.slice(post)]) {
        const side = Math.sign(half.at(-1)[0] - half[0][0]);
        const knot = Knot.fromCurves([[...half, [side * far, -far, 0], [-side * far, -far, 0]]], 500);
        assert.ok(jonesOf('figureEight').includes(jones(knot)));
    }
});

test('aguanta, y al soltar la cola el lazo no corre', () => {
    const {trial, outcome} = release(EIGHT_LOOP, 0.38);
    assert.equal(outcome, Outcome.HOLDS);
    const held = new Trial(EIGHT_LOOP, {friction: 0.38, load: LOAD});
    // Es largo, y tarda más que los otros en apretarse
    for (let k = 0; k < 300; k++) held.advance(70);
    assert.equal(held.outcome, Outcome.HELD);
    assert.ok(Math.abs(held.rope.tip(0)[0] - trial.rope.tip(0)[0]) < 4);
});
