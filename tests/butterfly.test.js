/** El mariposa: que esté bien atado, y lo que la página dice de él. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildKnot} from '../src/core/knots/catalog.js';
import {findEntry} from '../src/core/knots/entries.js';
import {Knot} from '../src/core/knots/knot.js';
import {buildPractical, PracticalKnot} from '../src/core/rope/practical-knots.js';
import {Outcome} from '../src/core/rope/trial.js';
import {simplestView} from '../src/core/topology/crossings.js';
import {jonesPolynomial} from '../src/core/topology/jones.js';
import {release} from './rope-trial.js';

const {BUTTERFLY, ZEPPELIN} = PracticalKnot;

const jones = (knot) => {
    const {coefficients, lowest} = jonesPolynomial(knot, simplestView(knot).crossings);
    return [coefficients.join(), lowest].join(' desde ');
};
/** El polinomio de un nudo cerrado del catálogo, y el de su imagen en el espejo. */
const jonesOf = (id) => {
    const knot = buildKnot(findEntry(id));
    return [knot, knot.mirrored()].map(jones);
};

test('aguanta con la cuerda del comienzo, y necesita más fricción que el Zepelín', () => {
    assert.equal(release(BUTTERFLY, 0.38).outcome, Outcome.HOLDS);
    assert.equal(release(BUTTERFLY, 0.16).outcome, Outcome.LOOSE);
    assert.equal(release(ZEPPELIN, 0.16).outcome, Outcome.HOLDS);
});

test('cada cuerda es un nudo simple, y con las colas unidas se desata, como el lazo', () => {
    const {strands} = buildPractical(BUTTERFLY), high = 40;
    for (const strand of strands) {
        const [x, , z] = strand[0];
        const knot = Knot.fromCurves([[...strand, [2 * x, 0, high], [2 * x, 0, z]]], 500);
        assert.ok(jonesOf('trefoil').includes(jones(knot)));
    }
    const [a, b] = strands, far = 60, back = [[far, 0, 0], [far, -far, 0], [-far, -far, 0], [-far, 0, 0]];
    const whole = Knot.fromCurves([[...a, ...b.toReversed(), ...back]], 600);
    assert.ok(jonesOf('tangledCircle').includes(jones(whole)));
});
