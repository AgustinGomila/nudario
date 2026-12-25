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

for (const id of ['brunnianChain', 'link-9-3-12', 'link-9-3-20', 'link-9-3-21']) {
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

// En una curva cerrada los empujes estiraban los lados, y los lados largos se empujaban más: llegaban a medir 50
test('tirando de la cinta más ancha, con pulsos, no salen picas, y la mano no pierde la fuerza', () => {
    const relaxer = new Relaxer(buildKnot(findEntry('sum-3-1-7-6e'))), {knot} = relaxer, reach = 1.2 * knot.radius();
    let seed = 4 * 7919;
    const random = () => (seed = seed * 48271 % 2147483647) / 2147483647;
    Object.assign(relaxer, {
        diameter: WIDEST, bounds: reach, wave: {amplitude: 1.5, length: 20, period: 240, pulses: 1},
    });
    for (let k = 0; k < 900; k++) relaxer.step();
    for (let grab = 0; grab < 4; grab++) {
        const vertex = Math.floor(random() * knot.vertexCount);
        relaxer.pull = {vertex, target: [0, 1, 2].map(() => 1.3 * reach * (2 * random() - 1))};
        relaxer.step();
        assert.ok(relaxer.effort.pullStrength > 0.97, 'cada tirón empieza con toda la fuerza');
        for (let k = 0; k < 700; k++) {
            relaxer.step();
            assert.ok(longest(knot) < 1.4, `un lado mide ${longest(knot)}, tirón ${grab}, paso ${k}`);
        }
        relaxer.pull = null;
        for (let k = 0; k < 120; k++) relaxer.step();
    }
});

test('un tirón fuerte no deja la cinta más angosta: al soltarla recupera su ancho', () => {
    const relaxer = new Relaxer(buildKnot(findEntry('sum-3-1-7-6e'))), {knot} = relaxer, width = 1.8;
    let seed = 7919;
    const random = () => (seed = seed * 48271 % 2147483647) / 2147483647;
    Object.assign(relaxer, {diameter: width, bounds: 1.3 * knot.radius()});
    for (let k = 0; k < 700; k++) relaxer.step();
    for (let grab = 0; grab < 8; grab++) {
        const vertex = Math.floor(random() * knot.vertexCount);
        relaxer.pull = {vertex, target: [0, 1, 2].map(() => 1.3 * relaxer.bounds * (2 * random() - 1))};
        for (let k = 0; k < 500; k++) relaxer.step();
        relaxer.pull = null;
        relaxer.rest();
        for (let k = 0; k < 600; k++) relaxer.step();
        assert.ok(relaxer.effort.rest >= width, `queda en ${relaxer.effort.rest} después del tirón ${grab}`);
    }
});

// La repulsión lejana tensa la cuerda y aprieta el nudo. Antes cedía la cinta: quedaba metida en sí misma para siempre
test('con mucha repulsión lejana y pulsos, cede la repulsión y no la cinta', () => {
    const relaxer = new Relaxer(buildKnot(findEntry('sum-3-1-7-6e'))), {knot} = relaxer;
    let seed = 7919;
    const random = () => (seed = seed * 48271 % 2147483647) / 2147483647;
    Object.assign(relaxer, {
        diameter: WIDEST, bounds: 32, inertia: 0.74, repulsion: Repulsion.FAR, repulsionStrength: 2.1,
        wave: {amplitude: 1.75, length: 24, period: 300, pulses: 1},
    });
    for (let k = 0; k < 1200; k++) relaxer.step();
    for (let grab = 0; grab < 4; grab++) {
        const vertex = Math.floor(random() * knot.vertexCount);
        relaxer.pull = {vertex, target: [0, 1, 2].map(() => 40 * (2 * random() - 1))};
        for (let k = 0; k < 700; k++) relaxer.step();
        relaxer.pull = null;
        relaxer.rest();
        for (let k = 0; k < 500; k++) relaxer.step();
    }
    for (let k = 0; k < 2000; k++) relaxer.step();
    assert.ok(relaxer.effort.rest > 0.95 * WIDEST, `las hebras se apoyan a ${relaxer.effort.rest}`);
});

// El pulso pedía ir más rápido que el tope de la relajación: en lugar de una onda, la cinta se arrugaba
test('los pulsos más altos y rápidos no arrugan la cinta más ancha', () => {
    const relaxer = new Relaxer(buildKnot(findEntry('sum-3-1-7-6e'))), {knot} = relaxer;
    Object.assign(relaxer, {
        diameter: WIDEST, bounds: 32, inertia: 0.74, repulsion: Repulsion.FAR, repulsionStrength: 2.1,
    });
    for (let k = 0; k < 1500; k++) relaxer.step();
    relaxer.wave = {amplitude: 3, length: 40, period: 20, pulses: 1};
    for (let k = 1; k <= 4000; k++) {
        relaxer.step();
        // Primero tiene que terminar de tomar su ancho
        if (k < 2000 || k % 50 !== 0) continue;
        assert.ok(relaxer.effort.rest > 0.95 * WIDEST, `se apoyan a ${relaxer.effort.rest} en el paso ${k}`);
        assert.ok(sharpest(knot) > 0, `puntas en el paso ${k}`);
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
    const knot = buildKnot(findEntry('link-9-3-21')), relaxer = new Relaxer(knot);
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
