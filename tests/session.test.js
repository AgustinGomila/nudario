import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Phase} from '../src/app/knot-modes.js';
import {KnotSession} from '../src/app/knot-session.js';
import {finish} from '../src/core/gradual.js';
import {CATALOG} from '../src/core/knots/catalog.js';
import {gradualSimplestView, simplestView} from '../src/core/topology/crossings.js';
import {polynomialText} from '../src/ui/polynomial-text.js';
import {STRINGS} from '../src/ui/strings.js';

const session = (id = 'trefoil') => {
    const s = new KnotSession();
    s.load(id);
    return s;
};

test('relaja hasta acomodarse y después no simula más', () => {
    const s = session();
    s.advance(20000, Infinity, () => 0);
    assert.equal(s.phase, Phase.SETTLED);
    assert.equal(s.active, false);
    const {steps} = s;
    s.advance(10, Infinity, () => 0);
    assert.equal(s.steps, steps);
});

test('en pausa no se mueve, pero se puede tirar de la cuerda', () => {
    const s = session();
    s.relaxing = false;
    const before = s.knot.positions.slice();
    s.advance(10, Infinity, () => 0);
    assert.deepEqual(s.knot.positions, before);
    s.grab(0, [30, 0, 0]);
    s.advance(10, Infinity, () => 0);
    assert.notDeepEqual(s.knot.positions, before);
    s.release();
    // Solo vuelve al centro, sin dar pasos
    const {steps} = s;
    for (let k = 0; s.active && k < 200; k++) s.advance(10, Infinity, () => 0);
    assert.equal(s.active, false);
    assert.equal(s.steps, steps);
});

test('soltar la cuerda o cambiar la repulsión reanuda la relajación', () => {
    const s = session();
    s.advance(20000, Infinity, () => 0);
    s.repulsion = 'far';
    assert.equal(s.phase, Phase.RELAXING);
});

test('respeta el tiempo límite del cuadro', () => {
    const s = session();
    let clock = 0;
    s.advance(100, 3, {now: () => ++clock});
    assert.equal(s.steps, 3);
});

test('la vista más simple da lo mismo repartida entre cuadros', () => {
    for (const id of ['trefoil', 'torus-7-10', 'whitehead']) {
        const {knot} = session(id);
        assert.deepEqual(finish(gradualSimplestView(knot)), simplestView(knot), id);
    }
});

test('avisa si el nudo cambió', () => {
    const s = session();
    assert.equal(s.measure().intact, true);
    // Aplastarlo contra un círculo: ya no es un trébol
    const p = s.knot.positions, n = s.knot.vertexCount;
    for (let i = 0; i < n; i++) p.set([Math.cos(2 * Math.PI * i / n), Math.sin(2 * Math.PI * i / n), 0], 3 * i);
    assert.equal(s.measure().intact, false);
});

test('cada nudo y cada fase tienen texto', () => {
    for (const {id} of CATALOG) assert.ok(STRINGS.knots[id]?.name && STRINGS.knots[id].note, id);
    for (const phase of Object.values(Phase)) assert.ok(STRINGS.phases[phase], phase);
});

test('polinomio como texto', () => {
    assert.equal(polynomialText([1, -3, 1]), '1 − 3t + t²');
    assert.equal(polynomialText([1, -1, 0, 1, 0, -1, 1]), '1 − t + t³ − t⁵ + t⁶');
    assert.equal(polynomialText([1]), '1');
    assert.equal(polynomialText([]), '0');
});

test('desatar en 4D cambia lo que se ve, y al apagarlo vuelve el nudo de antes', () => {
    const s = session();
    s.advance(200, Infinity, () => 0);
    s.relaxing = false;
    s.setUntangling(true);
    assert.equal(s.phase, Phase.UNTANGLING);
    const {steps} = s, before = s.restingKnot.positions.slice();
    assert.equal(steps, 0);
    s.grab(0, [30, 0, 0]);
    assert.equal(s.grabbedVertex, null, 'no se tira de una proyección');
    s.advance(20000, Infinity, () => 0);
    assert.equal(s.phase, Phase.UNTANGLED);
    assert.equal(s.active, false);
    assert.deepEqual([s.measure().polynomial, s.measure().intact, s.measure().untangling], [[1], false, true]);
    s.setUntangling(false);
    assert.deepEqual(s.knot.positions, before);
    assert.equal(s.steps, 200);
    assert.equal(s.measure().intact, true);
});

test('girar en 4D y desatar se excluyen', () => {
    const s = session();
    s.setFour(true);
    s.setUntangling(true);
    assert.equal(s.four, null);
    s.setFour(true);
    assert.equal(s.untangler, null);
    s.setUntangling(true);
    s.load('hopf');
    assert.equal(s.untangler, null);
});

test('al engrosar la cuerda, un nudo ya acomodado se vuelve a hacer lugar', () => {
    const session = new KnotSession();
    session.load('figureEight');
    session.diameter = 0.72;
    session.advance(20000, Infinity, () => 0);
    assert.equal(session.phase, Phase.SETTLED);
    session.diameter = 0.72;
    assert.equal(session.phase, Phase.SETTLED);
    session.diameter = 3;
    assert.equal(session.phase, Phase.RELAXING);
    session.advance(300, Infinity, () => 0);
    assert.ok(session.measure().intact);
});
