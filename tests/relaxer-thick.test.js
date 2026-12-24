/** Cuerdas gruesas, como la cinta más ancha, y cuerdas largas, como las tramas grandes. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {Relaxer, Repulsion} from '../src/core/dynamics/relaxer.js';
import {segmentDistance} from '../src/core/geometry/segments.js';
import {buildKnot} from '../src/core/knots/catalog.js';
import {plainPattern} from '../src/core/knots/celtic.js';
import {celticEntry, findEntry} from '../src/core/knots/entries.js';

/** El ancho máximo del control de la cinta, en lados. */
const WIDEST = 3;
/** Más que esto por paso ya se ve como una sacudida. */
const TREMBLING = 0.03;

/** Coseno del doblez más cerrado: 1 es derecho, y −1, una punta. */
function sharpest({positions: p, next, previous, vertexCount}) {
    const side = (a, b) => [0, 1, 2].map((c) => p[3 * b + c] - p[3 * a + c]);
    return Math.min(...Array.from({length: vertexCount}, (_, i) => {
        const u = side(previous[i], i), v = side(i, next[i]);
        return (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / Math.hypot(...u) / Math.hypot(...v);
    }));
}

/** El lado más largo. */
const longest = ({positions: p, next, vertexCount}) => Math.max(...Array.from({length: vertexCount}, (_, i) => (
    Math.hypot(...[0, 1, 2].map((c) => p[3 * next[i] + c] - p[3 * i + c])))));

for (const id of ['brunnianChain', 'enlace-9-3-12', 'enlace-9-3-20', 'enlace-9-3-21']) {
    test(`${id} se calma con la cinta más ancha, sin sacar puntas`, () => {
        const relaxer = new Relaxer(buildKnot(findEntry(id)));
        relaxer.diameter = WIDEST;
        let most = 0;
        for (let k = 1; k <= 4000; k++) {
            relaxer.step();
            if (k > 1200) most = Math.max(most, relaxer.lastMovement);
            if (k % 100 === 0) assert.ok(sharpest(relaxer.knot) > 0, `puntas en el paso ${k}`);
        }
        assert.ok(most < TREMBLING, `se mueve ${most}`);
    });
}

// A la cuerda más corta de la cadena no le alcanzaba el largo: se estiraba y, después de 2000 pasos, se arrugaba
for (const [name, options, diameter] of [
    ['con gravedad y poca inercia', {gravity: 0.008, floor: -15, inertia: 0.5}, WIDEST],
    ['con la repulsión al máximo', {repulsionStrength: 4, inertia: 0.8}, WIDEST],
    ['fina, con la repulsión lejana al máximo', {repulsionStrength: 4, repulsion: Repulsion.FAR}, 0.72],
]) {
    test(`la cadena brunniana no se estira ni saca puntas ${name}`, () => {
        const relaxer = Object.assign(new Relaxer(buildKnot(findEntry('brunnianChain'))), options, {diameter});
        for (let k = 1; k <= 5000; k++) {
            relaxer.step();
            if (k % 100 !== 0) continue;
            assert.ok(sharpest(relaxer.knot) > 0, `puntas en el paso ${k}`);
            assert.ok(longest(relaxer.knot) < 1.2, `un lado mide ${longest(relaxer.knot)} en el paso ${k}`);
        }
    });
}

test('la cadena brunniana, con gravedad, tampoco se arruga si se ensancha una cinta ya acomodada', () => {
    const session = new KnotSession();
    session.load('brunnianChain');
    session.floor = -15;
    session.adjustRope({gravity: 0.008, diameter: 1.8});
    session.advance(1500, Infinity);
    session.diameter = WIDEST;
    for (let k = 0; k < 100; k++) {
        const before = session.knot.positions.slice();
        session.advance(1, Infinity);
        const moved = Math.max(...session.knot.positions.map((v, a) => Math.abs(v - before[a])));
        // Los primeros pasos cae al piso
        assert.ok(k < 10 || moved < 0.1, `se sacude ${moved} en el paso ${session.steps}`);
        assert.ok(longest(session.knot) < 1.2, `se estira en el paso ${session.steps}`);
        session.advance(49, Infinity);
    }
});

test('mientras engorda no se da por acomodada, y llega al grosor pedido si entra', () => {
    const session = new KnotSession();
    session.load('trefoil');
    session.diameter = WIDEST;
    session.advance(6000, Infinity);
    const {positions: p, next, vertexCount: n} = session.knot, out = new Float64Array(5);
    let apart = Infinity;
    for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
            if (Math.min(j - i, n - j + i) <= 8) continue;
            apart = Math.min(apart, segmentDistance(p, i, next[i], j, next[j], out));
        }
    }
    assert.ok(!session.active && apart > WIDEST - 0.1, `quedan a ${apart}`);
});

test('en una cuerda larga, la repulsión de a grupos es casi la de todos los pares', () => {
    const knot = buildKnot(celticEntry(plainPattern('panel', 5, 4))), relaxer = new Relaxer(knot), n = knot.vertexCount;
    for (const near of [true, false]) {
        relaxer._force.fill(0);
        for (let i = 0; i < n; i++) relaxer._repel(i, i + 1, n, 1, near);
        const exact = relaxer._force.slice();
        relaxer._force.fill(0);
        relaxer._addGroupedRepulsion(1, near);
        const error = Math.hypot(...exact.map((v, a) => v - relaxer._force[a])) / Math.hypot(...exact);
        assert.ok(error > 0 && error < 0.05, `se aparta ${error}`);
    }
});

test('la lista de lados cercanos no pierde ningún apoyo, aunque el nudo se mueva o gire de golpe', () => {
    const knot = buildKnot(findEntry('enlace-9-3-21')), relaxer = new Relaxer(knot);
    const {next, vertexCount: n} = knot, out = new Float64Array(5);
    relaxer.diameter = 0.72;
    for (let k = 0; k < 5; k++) {
        const p = knot.positions.slice();
        relaxer.step();
        let closest = Infinity;
        for (let i = 0; i < n; i++) {
            for (let j = i + 1; j < n; j++) {
                if (next[i] === j || next[j] === i) continue;
                closest = Math.min(closest, segmentDistance(p, i, next[i], j, next[j], out));
            }
        }
        assert.equal(relaxer.clearance, closest);
        for (let s = 0; s < 40; s++) relaxer.step();
        if (k === 1) knot.move([3, 0, 0]);
        if (k === 2) knot.rotate([0, 1, 0], 1);
        if (k === 3) relaxer.rotate([1, 0, 0], 1);
    }
});
