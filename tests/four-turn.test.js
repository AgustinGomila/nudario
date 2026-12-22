import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession, Phase} from '../src/app/knot-session.js';
import {CATALOG} from '../src/core/knots/catalog.js';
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

test('en 4D ningún nudo cambia: ni el polinomio, ni el número de enlace con su signo', () => {
    for (const {id} of CATALOG) {
        const session = inFour(id, 400), {linking} = session.measure();
        for (let k = 0; k < 24; k++) {
            session.fourAngle = TURN * (k + 0.3) / 24;
            const measures = session.measure();
            assert.equal(measures.intact, true, `${id} ${k}`);
            assert.deepEqual(measures.linking, linking, `${id} ${k}`);
        }
    }
});

test('ningún tramo se va al infinito, y el nudo no cambia de tamaño en pantalla', () => {
    for (const {id} of CATALOG) {
        const session = inFour(id, 400), size = session.restingKnot.radius();
        for (let k = 0; k < 60; k++) {
            session.fourAngle = TURN * k / 60;
            const {knot} = session, scale = Math.max(...knot.scale);
            assert.ok(knot.positions.every(Number.isFinite) && scale < 15, `${id}: ${scale}`);
            assert.ok(knot.radius() < 1.6 * size && knot.radius() > 0.6 * size, id);
        }
    }
});

test('con ángulo cero y con una vuelta entera queda como en reposo, también si se lo gira', () => {
    const session = inFour('figureEight', 300);
    session.rotate([0.6, 0, 0.8], 1.1);
    for (const angle of [0, TURN]) {
        session.fourAngle = angle;
        const {knot, restingKnot} = session, ratio = knot.vertexCount / restingKnot.vertexCount;
        for (let i = 0; i < restingKnot.vertexCount; i++) {
            for (let c = 0; c < 3; c++) {
                assert.ok(Math.abs(knot.positions[3 * ratio * i + c] - restingKnot.positions[3 * i + c]) < 1e-6);
            }
        }
        assert.ok(knot.scale.every((v) => Math.abs(v - 1) < 1e-6));
    }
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

test('la superficie gira con la cuerda: el borde sigue encima y las normales, perpendiculares', () => {
    const session = inFour('trefoil', 400), work = seifertSurface(session.restingKnot);
    let result = work.next();
    while (!result.done) result = work.next();
    const surface = result.value;
    for (const angle of [0.8, 2.5, 4]) {
        session.fourAngle = angle;
        const {positions, normals, triangles} = session.four.carry(surface), p = session.knot.positions;
        for (let v = surface.ropeStart; v < positions.length / 3; v += 7) {
            let nearest = Infinity;
            for (let i = 0; i < p.length; i += 3) {
                nearest = Math.min(nearest, Math.hypot(p[i] - positions[3 * v], p[i + 1] - positions[3 * v + 1], p[i + 2] - positions[3 * v + 2]));
            }
            assert.ok(nearest < 1.2, `${nearest}`);
        }
        let aligned = 0, count = 0;
        for (let i = 0; i < triangles.length; i += 3) {
            const [a, b, c] = [0, 1, 2].map((k) => positions.subarray(3 * triangles[i + k], 3 * triangles[i + k] + 3));
            const u = [0, 1, 2].map((k) => b[k] - a[k]), w = [0, 1, 2].map((k) => c[k] - a[k]);
            const n = [0, 1, 2].map((k) => u[(k + 1) % 3] * w[(k + 2) % 3] - u[(k + 2) % 3] * w[(k + 1) % 3]);
            const m = normals.subarray(3 * triangles[i], 3 * triangles[i] + 3);
            if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] > 0) aligned++;
            count++;
        }
        assert.ok(aligned > 0.98 * count, `${angle}: ${aligned} de ${count}`);
    }
});
