import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession, Phase} from '../src/app/knot-session.js';
import {CATALOG} from '../src/core/knots/catalog.js';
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
    assert.equal(s.active, false);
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
    s.advance(100, 3, () => ++clock);
    assert.equal(s.steps, 3);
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
