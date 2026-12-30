/** El Zepelín y el Carrick: que estén bien atados, y lo que la página dice de ellos. */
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

const {ZEPPELIN, CARRICK} = PracticalKnot;

test('con la cuerda del comienzo aguantan los dos', () => {
    for (const knot of [ZEPPELIN, CARRICK]) {
        const {before, outcome} = release(knot, 0.38);
        assert.deepEqual([before, outcome], [Outcome.HELD, Outcome.HOLDS], knot);
    }
});

test('aguantan con una cuerda en que la vuelta de escota se suelta', () => {
    for (const knot of [ZEPPELIN, CARRICK]) assert.equal(release(knot, 0.1).outcome, Outcome.HOLDS, knot);
    for (const knot of [ZEPPELIN, CARRICK]) assert.equal(release(knot, 0.02).outcome, Outcome.LOOSE, knot);
});

test('el Carrick corre bastante más que el Zepelín antes de apretarse', () => {
    const [carrick, zeppelin] = [CARRICK, ZEPPELIN].map((knot) => {
        const {rope} = release(knot, 0.38).trial, [first] = buildPractical(knot).strands;
        return first[0][0] - rope.tip(0)[0];
    });
    assert.ok(carrick > 2 * zeppelin, `${carrick} y ${zeppelin}`);
});

/** Por cuerda, si pasa por arriba en cada cruce, en orden, vista desde arriba. */
function overs(strands) {
    const passes = strands.map(() => []);
    const edges = strands.flatMap((strand, k) => strand.slice(1).map((to, i) => ({from: strand[i], to, k, i})));
    edges.forEach((a, n) => {
        for (const b of edges.slice(n + 1)) {
            const u = a.to.map((v, c) => v - a.from[c]), w = b.to.map((v, c) => v - b.from[c]);
            const x = b.from[0] - a.from[0], y = b.from[1] - a.from[1], det = u[0] * w[1] - u[1] * w[0];
            const s = (x * w[1] - y * w[0]) / det, t = (x * u[1] - y * u[0]) / det;
            if (det === 0 || s < 0 || s >= 1 || t < 0 || t >= 1) continue;
            const isOver = a.from[2] + s * u[2] > b.from[2] + t * w[2];
            passes[a.k].push([a.i + s, isOver]);
            passes[b.k].push([b.i + t, !isOver]);
        }
    });
    return passes.map((list) => list.sort(([a], [b]) => a - b).map(([, isOver]) => isOver));
}

test('el Carrick tiene ocho cruces, alternados, y las partes firmes en diagonal', () => {
    const {strands} = buildPractical(CARRICK), passes = overs(strands);
    assert.equal(passes.flat().length, 16);
    for (const list of passes) list.slice(1).forEach((isOver, k) => assert.notEqual(isOver, list[k]));
    const [[x, y], [u, v]] = strands.map(([start]) => start);
    assert.ok(x * u < 0 && y * v < 0);
});

test('cada cuerda del Zepelín es un nudo simple, y una es la imagen de la otra', () => {
    const jones = (knot) => {
        const {coefficients, lowest} = jonesPolynomial(knot, simplestView(knot).crossings);
        return [coefficients.join(), lowest].join(' desde ');
    };
    const found = buildPractical(ZEPPELIN).strands.map((strand) => {
        const [x, , z] = strand.at(-1), side = Math.sign(strand[0][0]);
        return jones(Knot.fromCurves([[...strand, [x, 0, 2 * z], [60 * side, 0, 2 * z]]], 500));
    });
    const trefoil = buildKnot(findEntry('trefoil'));
    assert.deepEqual(found.sort(), [trefoil, trefoil.mirrored()].map(jones).sort());
});
