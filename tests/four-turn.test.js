import assert from 'node:assert/strict';
import {test} from 'node:test';
import {FourSurface} from '../src/app/four-surface.js';
import {Phase} from '../src/app/knot-modes.js';
import {KnotSession} from '../src/app/knot-session.js';
import {FourTurn} from '../src/core/geometry/four-turn.js';
import {ropeCenter} from '../src/core/geometry/curves.js';
import {CATALOG} from '../src/core/knots/catalog.js';
import {alexanderPolynomial} from '../src/core/topology/alexander.js';
import {seifertSurface} from '../src/core/topology/seifert-surface.js';

const still = () => 0;
const TURN = 2 * Math.PI;

function inFour(id, steps) {
    const session = new KnotSession();
    session.load(id);
    session.advance(steps, Infinity, still);
    session.setFour(true);
    return session;
}

/** Lo más que se movió un vértice entre dos posiciones. */
function largestMove(a, b) {
    let most = 0;
    for (let i = 0; i < a.length; i += 3) {
        most = Math.max(most, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]));
    }
    return most;
}

test('el nudo se apoya en la esfera, en puntos distintos', () => {
    const {positions, next} = inFour('trefoil', 400).restingKnot;
    const lifted = new FourTurn(positions, next).lift(positions);
    for (let i = 0; i < lifted.length; i += 4) {
        assert.ok(Math.abs(Math.hypot(...lifted.subarray(i, i + 4)) - 1) < 1e-9);
    }
});

test('con ángulo cero y con 2π queda como en reposo, también si se lo gira', () => {
    for (const {id} of CATALOG) {
        const session = inFour(id, 300);
        session.rotate([0.6, 0, 0.8], 1.1);
        for (const angle of [0, TURN]) {
            session.fourAngle = angle;
            const {knot, restingKnot} = session, ratio = knot.vertexCount / restingKnot.vertexCount;
            const shown = restingKnot.positions.map((_, i) => knot.positions[3 * ratio * Math.floor(i / 3) + i % 3]);
            assert.ok(largestMove(shown, restingKnot.positions) < 1e-6, id);
        }
    }
});

test('se mueve sin saltos, no se va lejos y no es un giro rígido', () => {
    for (const {id} of CATALOG) {
        const session = inFour(id, 1200), size = session.restingKnot.radius(), steps = 720;
        assert.ok(session.four.radius < 1.7 * size, `${id}: ${session.four.radius / size}`);
        const span = ({positions: p}, i, j) =>
            Math.hypot(p[3 * i] - p[3 * j], p[3 * i + 1] - p[3 * j + 1], p[3 * i + 2] - p[3 * j + 2]);
        const quarter = Math.floor(session.knot.vertexCount / 4), spans = [];
        let before = session.knot.positions.slice();
        for (let k = 1; k <= steps; k++) {
            session.fourAngle = TURN * k / steps;
            const {knot} = session;
            assert.ok(largestMove(knot.positions, before) < 0.06 * size,
                `${id}: ${largestMove(knot.positions, before) / size}`);
            assert.ok(knot.radius() <= 1.01 * session.four.radius, id);
            before = knot.positions.slice();
            spans.push(span(knot, 0, quarter));
        }
        assert.ok(Math.max(...spans) > 1.5 * Math.min(...spans), id);
    }
});

test('el centro del nudo no se mueve, ni en 4D ni con el giro común', () => {
    const offset = ({positions, next}) => Math.hypot(...ropeCenter(positions, next));
    for (const {id} of CATALOG) {
        const session = inFour(id, 1200), start = ropeCenter(session.knot.positions, session.knot.next);
        assert.ok(offset(session.restingKnot) < 1e-9 && offset(session.knot) < 0.01, id);
        for (let k = 1; k <= 100; k++) {
            session.fourAngle = TURN * k / 100;
            assert.ok(largestMove(ropeCenter(session.knot.positions, session.knot.next), start) < 1e-9, id);
        }
        session.setFour(false);
        for (const axis of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
            session.rotate(axis, 1);
            assert.ok(offset(session.knot) < 1e-9, id);
        }
    }
});

test('tras tirar de la cuerda en pausa, el nudo vuelve a su centro y gira alrededor de él', () => {
    const session = new KnotSession();
    session.load('trefoil');
    session.relaxing = false;
    session.grab(0, [40, 0, 0]);
    session.advance(200, Infinity, still);
    const {positions, next} = session.knot;
    assert.ok(Math.hypot(...ropeCenter(positions, next)) > 0.1);
    session.release();
    while (session.active) session.advance(1, Infinity, still);
    session.rotate([0, 1, 0], 2);
    assert.ok(Math.hypot(...ropeCenter(positions, next)) < 1e-9);
});

test('la proyección se atraviesa, y los datos siguen siendo los del nudo', () => {
    const session = inFour('trefoil', 1200), seen = new Set();
    for (let k = 0; k < 90; k++) {
        session.fourAngle = TURN * (k + 0.3) / 90;
        seen.add(alexanderPolynomial(session.knot).join());
        assert.equal(session.measure().intact, true);
    }
    assert.ok(seen.size > 1, [...seen].join(' / '));
});

test('en 4D no se relaja ni se arrastra; al salir vuelve el mismo nudo y sigue', () => {
    const session = new KnotSession();
    session.load('trefoil');
    session.advance(50, Infinity, still);
    const {knot} = session;
    session.setFour(true);
    session.grab(0, [30, 0, 0]);
    session.advance(10, Infinity, still);
    assert.equal(session.phase, Phase.FOUR);
    assert.equal(session.steps, 50);
    assert.equal(session.grabbedVertex, null);
    session.setFour(false);
    assert.equal(session.knot, knot);
    session.advance(10, Infinity, still);
    assert.equal(session.steps, 60);
    session.setFour(true);
    session.load('hopf');
    assert.equal(session.four, null);
});

test('la superficie gira con la cuerda: en reposo es la misma, y nunca se aleja', () => {
    for (const {id} of CATALOG) {
        const session = inFour(id, 1200), work = seifertSurface(session.restingKnot);
        let result = work.next();
        while (!result.done) result = work.next();
        const surface = result.value, turned = new FourSurface();
        assert.ok(largestMove(turned.at(surface, session.four).positions, surface.positions) < 0.25, id);
        for (let k = 0; k < 24; k++) {
            session.fourAngle = TURN * k / 24;
            const {positions: p, normals} = turned.at(surface, session.four);
            assert.ok(p.every(Number.isFinite) && normals.every(Number.isFinite), id);
            for (let i = 0; i < p.length; i += 3) {
                const reach = Math.hypot(p[i], p[i + 1], p[i + 2]) / session.four.radius;
                assert.ok(reach <= 1.1, `${id}: ${reach}`);
            }
            // El borde sigue sobre la cuerda
            const {positions: rope} = session.knot;
            for (let v = surface.ropeStart; v < p.length / 3; v += 25) {
                let nearest = Infinity;
                for (let i = 0; i < rope.length; i += 3) {
                    nearest = Math.min(nearest, Math.hypot(rope[i] - p[3 * v], rope[i + 1] - p[3 * v + 1],
                        rope[i + 2] - p[3 * v + 2]));
                }
                assert.ok(nearest < 1.2, `${id}: ${nearest}`);
            }
        }
    }
});
