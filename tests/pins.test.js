/** Fijar puntos: no se mueven, el nudo sigue siendo el mismo, y soltar o tocar hace lo que se espera. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {Relaxer} from '../src/core/dynamics/relaxer.js';
import {buildKnot, CATALOG} from '../src/core/knots/catalog.js';
import {axisVector} from '../src/core/geometry/vectors.js';
import {alexanderPolynomial} from '../src/core/topology/alexander.js';
import {findCrossings} from '../src/core/topology/crossings.js';

/** Cuánto se tira en las pruebas, en lados. */
const FAR = 30;

const pointOf = ({positions}, vertex) => [...positions.subarray(3 * vertex, 3 * vertex + 3)];
const session = (id = 'trefoil') => {
    const s = new KnotSession();
    s.load(id);
    s.pinning = true;
    s.advance(200, Infinity);
    return s;
};
/** Lleva un vértice hacia x y lo suelta. */
const dragTo = (s, vertex, offset, steps = 400) => {
    const [x, y, z] = pointOf(s.knot, vertex);
    s.grab(vertex, [x, y, z]);
    s.grab(s.grabbedVertex, [x + offset, y, z]);
    s.advance(steps, Infinity);
    s.drop();
};
const touch = (s, vertex) => {
    s.grab(vertex, pointOf(s.knot, vertex));
    s.advance(5, Infinity);
    s.drop();
};

test('un vértice fijo no se mueve, y tironear del resto no rompe ningún nudo', () => {
    for (const entry of CATALOG) {
        const knot = buildKnot(entry), relaxer = new Relaxer(knot), {count} = knot.components[0];
        for (let k = 0; k < 100; k++) relaxer.step();
        relaxer.pinned.add(0);
        const fixed = pointOf(knot, 0);
        for (const part of [0.5, 0.25, 0.75]) {
            const vertex = Math.floor(part * count), [x, y, z] = pointOf(knot, vertex);
            relaxer.pull = {vertex, target: [x + FAR, y - FAR, z]};
            for (let k = 0; k < 200; k++) relaxer.step();
            relaxer.pinned.add(vertex);
            relaxer.pull = null;
            for (let k = 0; k < 50; k++) relaxer.step();
        }
        assert.deepEqual(pointOf(knot, 0), fixed, entry.id);
        assert.deepEqual(alexanderPolynomial(knot), entry.alexander, entry.id);
    }
});

test('soltar la cuerda la deja fija ahí; sin la opción, no', () => {
    const s = session();
    dragTo(s, 10, FAR);
    assert.deepEqual([...s.pins], [10]);
    const at = pointOf(s.knot, 10);
    s.advance(300, Infinity);
    assert.deepEqual(pointOf(s.knot, 10), at, 'tampoco se recentra');
    assert.ok(s.measure().intact);
    s.pinning = false;
    assert.equal(s.pins.size, 0);
    dragTo(s, 10, FAR, 50);
    assert.equal(s.pins.size, 0);
});

test('tocar fija, tocar de nuevo libera, y tirar de un punto fijo lo corre', () => {
    const s = session();
    touch(s, 20);
    assert.deepEqual([...s.pins], [20]);
    dragTo(s, 21, 8);   // al lado: toma el que está fijo
    assert.deepEqual([...s.pins], [20]);
    touch(s, 19);
    assert.equal(s.pins.size, 0);
    // El primero y el último son vecinos
    touch(s, 0);
    touch(s, s.knot.vertexCount - 1);
    assert.equal(s.pins.size, 0);
});

test('interrumpir el tirón no fija nada, y otro nudo empieza sin puntos fijos', () => {
    const s = session();
    s.grab(10, [FAR, 0, 0]);
    s.release();
    assert.equal(s.pins.size, 0);
    s.drop();
    assert.equal(s.pins.size, 0);
    touch(s, 30);
    s.load('figureEight');
    assert.equal(s.pins.size, 0);
});

test('en pausa también se fijan', () => {
    const s = session();
    s.relaxing = false;
    dragTo(s, 10, 5);
    assert.deepEqual([...s.pins], [10]);
    assert.equal(s.active, false);
});

test('al quitar una cuerda quedan los puntos de las demás, y al cambiar un cruce, todos', () => {
    const s = session('borromean'), [first, second, third] = s.knot.components;
    for (const {start} of [first, second, third]) touch(s, start + 5);
    const at = pointOf(s.knot, third.start + 5);
    assert.ok(s.removeRope(1));
    assert.deepEqual([...s.pins], [5, first.count + 5]);
    assert.deepEqual(pointOf(s.knot, first.count + 5), at);

    const knot = session();
    touch(knot, 15);
    const direction = axisVector(2), crossings = findCrossings(knot.knot, direction);
    assert.ok(crossings.some((crossing) => knot.changeCrossing(direction, crossing)));
    while (knot.changing) knot.advance(1, Infinity);
    assert.deepEqual([...knot.pins], [15]);
});
