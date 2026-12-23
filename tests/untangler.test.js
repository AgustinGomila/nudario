/** En cuatro dimensiones todo nudo se desata, sin que la cuerda se toque. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Relaxer} from '../src/core/dynamics/relaxer.js';
import {Stage, Untangler} from '../src/core/dynamics/untangler.js';
import {segmentDistance4} from '../src/core/geometry/segments.js';
import {buildKnot, CATALOG, catalogEntry} from '../src/core/knots/catalog.js';
import {alexanderPolynomial} from '../src/core/topology/alexander.js';
import {linkingNumbers, simplestView} from '../src/core/topology/crossings.js';

/** Radio menor sobre radio mayor, desde el que una cuerda se toma por redonda. */
const ROUND = 0.95;
/** Pasos que alcanzan de sobra para todo el catálogo. */
const MAX_STEPS = 4000;

/** Giro de la cuerda en cada vértice, sumado y en vueltas: un círculo da 1, y las arrugas suman muchas. */
function totalTurning({positions: p, next, previous, vertexCount}) {
    let total = 0;
    for (let i = 0; i < vertexCount; i++) {
        const side = (from, to) => [0, 1, 2].map((c) => p[3 * to + c] - p[3 * from + c]);
        const a = side(previous[i], i), b = side(i, next[i]);
        const cos = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b));
        total += Math.acos(Math.min(1, Math.max(-1, cos)));
    }
    return total / (2 * Math.PI);
}

/** Centro y distancias mínima y máxima a él de los vértices de una cuerda. */
function ring(knot, {start, count}) {
    const points = Array.from({length: count}, (_, k) =>
        [...knot.positions.subarray(3 * (start + k), 3 * (start + k) + 3)]);
    const center = [0, 1, 2].map((c) => points.reduce((sum, p) => sum + p[c], 0) / count);
    const radii = points.map((p) => Math.hypot(...p.map((v, c) => v - center[c])));
    return {center, near: Math.min(...radii), far: Math.max(...radii)};
}

for (const entry of CATALOG) {
    test(`${entry.id} termina en círculos separados, sin tocarse en el camino`, () => {
        const knot = buildKnot(entry), relaxer = new Relaxer(knot);
        for (let k = 0; k < 200; k++) relaxer.step();
        const untangler = new Untangler(knot);
        while (untangler.stage !== Stage.DONE && untangler.steps < MAX_STEPS) {
            untangler.step();
            assert.ok(untangler.clearance > 0, `se tocó en el paso ${untangler.steps}`);
        }
        assert.equal(untangler.stage, Stage.DONE);
        const linked = knot.components.length > 1;
        assert.deepEqual(alexanderPolynomial(knot), linked ? [] : [1]);
        assert.ok(linkingNumbers(simplestView(knot).crossings, knot.components.length).every((n) => n === 0));
        assert.ok(untangler.heights.every((h) => Math.abs(h) < 0.05), 'vuelve al espacio de tres dimensiones');
        const rings = knot.components.map((component) => ring(knot, component));
        rings.forEach(({center, near, far}, a) => {
            assert.ok(near / far > ROUND, `es redonda: ${near.toFixed(1)} a ${far.toFixed(1)}`);
            for (const other of rings.slice(a + 1)) {
                const apart = Math.hypot(...center.map((v, c) => v - other.center[c]));
                assert.ok(apart > far + other.far, 'las cuerdas quedan una al lado de la otra');
            }
        });
    });
}

test('tampoco se toca entre un paso y el siguiente', () => {
    const knot = buildKnot(catalogEntry('figureEight')), untangler = new Untangler(knot), {next, vertexCount: n} = knot;
    const contact = new Float64Array(6);
    let crossed = false;
    for (let k = 0; k < 300; k++) {
        const before = untangler._points.slice(), reference = alexanderPolynomial(knot).join();
        untangler.step();
        crossed ||= alexanderPolynomial(knot).join() !== reference;
        for (const t of [0.25, 0.5, 0.75, 1]) {
            const between = before.map((v, i) => v + t * (untangler._points[i] - v));
            for (let i = 0; i < n; i++) {
                for (let j = i + 1; j < n; j++) {
                    if (next[i] === j || next[j] === i) continue;
                    assert.ok(segmentDistance4(between, i, next[i], j, next[j], contact) > 0);
                }
            }
        }
    }
    assert.ok(crossed, 'en la proyección sí se atraviesa');
});

test('girar mientras se desata no cambia las alturas ni el resultado', () => {
    const run = (turn) => {
        const untangler = new Untangler(buildKnot(catalogEntry('trefoil')));
        for (let k = 0; k < 60; k++) untangler.step();
        if (turn) untangler.rotate([0, 0, 1], 1);
        for (let k = 0; k < 60; k++) untangler.step();
        return untangler;
    };
    const still = run(false), turned = run(true);
    turned.heights.forEach((h, i) => assert.ok(Math.abs(h - still.heights[i]) < 1e-9));
    assert.ok(Math.abs(turned.knot.radius() - still.knot.radius()) < 1e-9);
});

test('la cuerda no se arruga mientras se desata', () => {
    for (const id of ['trefoil', 'figureEight', 'torus34']) {
        const knot = buildKnot(catalogEntry(id)), relaxer = new Relaxer(knot);
        for (let k = 0; k < 600; k++) relaxer.step();
        const untangler = new Untangler(knot), before = totalTurning(knot);
        for (let k = 0; k < 600; k++) {
            untangler.step();
            const now = totalTurning(knot);
            assert.ok(now < 1.5 * before,
                `${id}, paso ${k}: ${now.toFixed(1)} vueltas, y al empezar ${before.toFixed(1)}`);
        }
    }
});
