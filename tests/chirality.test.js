/** El trébol y su imagen: lo que la página de teoría dice al girarlos es cierto. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {ENCYCLOPEDIA} from '../src/core/knots/encyclopedia.js';
import {buildKnot} from '../src/core/knots/catalog.js';
import {findCrossings, FRONT} from '../src/core/topology/crossings.js';
import {jonesPolynomial} from '../src/core/topology/jones.js';
import {mirrorPair, turnAt, turned, TurnStage} from '../src/ui/chirality-bench.js';
import {TRANSLATIONS} from '../src/ui/strings.js';

const signs = (knot) => findCrossings(knot, FRONT).map(({sign}) => sign);

test('uno es derecho y el otro izquierdo', () => {
    assert.deepEqual(mirrorPair().map(signs), [[-1, -1, -1], [1, 1, 1]]);
});

test('a media vuelta la silueta es la del otro, y en cada cruce pasa por arriba la otra hebra', () => {
    const pair = mirrorPair();
    for (const [knot, other] of [pair, pair.toReversed()]) {
        const half = turned(knot, turnAt(3000).angle);
        half.positions.forEach((v, i) => {
            const expected = i % 3 === 2 ? -other.positions[i] : other.positions[i];
            assert.ok(Math.abs(v - expected) < 1e-9);
        });
        const [ours, theirs] = [half, other].map((k) => findCrossings(k, FRONT));
        assert.equal(ours.length, 3);
        for (const {over, under} of ours) {
            assert.ok(theirs.some((c) => Math.abs(c.over - under) < 1e-6 && Math.abs(c.under - over) < 1e-6));
        }
    }
});

test('en ningún momento de la vuelta cambia de signo, y termina donde empezó', () => {
    const [knot] = mirrorPair(), stages = new Set();
    for (let elapsed = 0; elapsed <= 8000; elapsed += 50) {
        const {angle, stage} = turnAt(elapsed), sum = signs(turned(knot, angle)).reduce((a, b) => a + b, 0);
        stages.add(stage);
        // Visto de canto puede sumar un rulo, pero nunca llega a los tres cruces positivos del otro
        assert.ok(sum < 0, `${elapsed} ms: ${sum}`);
    }
    assert.deepEqual([...stages], [TurnStage.TURNING, TurnStage.HALF, TurnStage.DONE]);
    assert.equal(turnAt(8000).angle, 0);
});

test('cada etapa tiene su texto', () => {
    for (const {theory} of Object.values(TRANSLATIONS)) {
        assert.deepEqual(Object.keys(theory.chirality.stages).sort(), Object.values(TurnStage).sort());
    }
});

test('26 de los 249 nudos tienen el polinomio de Jones de su imagen, y veinte son iguales a ella', () => {
    const knots = ENCYCLOPEDIA.filter(({components, crossings}) => components === 1 && crossings > 0);
    const jones = (knot) => {
        const {lowest, coefficients} = jonesPolynomial(knot, findCrossings(knot, FRONT));
        return [lowest, ...coefficients].join();
    };
    const same = knots.filter((entry) => {
        const knot = buildKnot(entry);
        return jones(knot) === jones(knot.mirrored());
    });
    assert.deepEqual([knots.length, same.length], [249, 26]);
    const equal = same.filter(({chiral}) => !chiral);
    assert.deepEqual([4, 6, 8, 10].map((n) => equal.filter(({crossings}) => crossings === n).length), [1, 1, 5, 13]);
    assert.ok(equal.length === 20 && same.some(({symbol, chiral}) => symbol === '9₄₂' && chiral));
});
