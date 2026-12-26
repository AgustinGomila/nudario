import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {rotateVectors} from '../src/core/geometry/rotation.js';
import {buildKnot, CATALOG, catalogEntry} from '../src/core/knots/catalog.js';
import {findEntry} from '../src/core/knots/entries.js';
import {Knot} from '../src/core/knots/knot.js';
import {alexanderPolynomial, knotDeterminant} from '../src/core/topology/alexander.js';
import {findCrossings} from '../src/core/topology/crossings.js';
import {arcRelations} from '../src/core/topology/diagram.js';
import {balancedValues, EquilibriumFollower, fromBehind, naturalModulus} from '../src/core/topology/equilibrium.js';
import {KnotAutomaton, RepairOrder} from '../src/core/topology/knot-automaton.js';

const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** Los del panel que tienen números, y otros más grandes: 10₁₂₃ tiene determinante 121. */
const NUMBERED = [...CATALOG.map(({id}) => id).filter((id) => id !== 'tangledCircle'), 'knot-9-47', 'knot-10-123'];
/** Un eje cualquiera, unitario. */
const TILTED = [0.36, 0.48, 0.8];

const modulusOf = (knot) => naturalModulus(knotDeterminant(alexanderPolynomial(knot)));

/** Si unos números cumplen en todos los cruces, según el autómata. */
function isBalanced(knot, crossings, values, modulus) {
    const automaton = new KnotAutomaton(arcRelations(knot, crossings), {modulus, order: RepairOrder.FIXED});
    automaton.restart(values);
    return automaton.balanced && !automaton.singleValue;
}

/** Sigue un nudo en los tres ejes, y comprueba cada estado. */
function followers(knot, name) {
    const modulus = modulusOf(knot), all = AXES.map((axis) => new EquilibriumFollower(axis));
    return () => all.map((follower, k) => {
        const crossings = findCrossings(knot, AXES[k]), {front, back} = follower.follow(knot, modulus, crossings);
        assert.ok(isBalanced(knot, crossings, front, modulus), name);
        assert.ok(isBalanced(knot, crossings.map(fromBehind), back, modulus), `${name}, desde atrás`);
        return {front, back};
    });
}

test('N es el determinante, un divisor si es muy grande, y 5 en los enlaces en que es 0', () => {
    assert.deepEqual([3, 99, 121, 101, 1, 0].map(naturalModulus), [3, 99, 11, Infinity, 1, 5]);
});

test('hay un estado inicial con más de un número justo cuando N y el determinante tienen un divisor común', () => {
    for (const {id} of CATALOG) {
        const knot = buildKnot(catalogEntry(id)), determinant = knotDeterminant(alexanderPolynomial(knot));
        const crossings = findCrossings(knot, [0.0131, 0.0273, 1]), diagram = arcRelations(knot, crossings);
        for (let modulus = 2; modulus <= 16; modulus++) {
            const values = balancedValues(diagram, modulus);
            const isShared = Array.from({length: modulus}, (_, d) => d)
                .some((d) => d > 1 && modulus % d === 0 && determinant % d === 0) || determinant % modulus === 0;
            assert.equal(values !== null, isShared, `${id}, N = ${modulus}`);
            if (values) assert.ok(isBalanced(knot, crossings, values, modulus), `${id}, N = ${modulus}`);
        }
    }
});

test('dos anillos sueltos llevan un número cada uno', () => {
    const ring = (x) => Array.from({length: 40}, (_, i) =>
        [x + Math.cos(i * Math.PI / 20), Math.sin(i * Math.PI / 20), 0]);
    const knot = Knot.fromCurves([ring(0), ring(5)], 80);
    assert.equal(new Set(new EquilibriumFollower([0, 0, 1]).follow(knot, 5).front).size, 2);
});

test('después de una vuelta entera, los números son los del comienzo, también con pasos grandes', () => {
    for (const id of NUMBERED) {
        const knot = buildKnot(findEntry(id)), start = knot.positions.slice();
        for (const turns of [150, 24]) {
            const follow = followers(knot, id), first = follow();
            for (let k = 1; k <= turns; k++) {
                knot.positions.set(start);
                if (k < turns) rotateVectors(knot.positions, TILTED, 2 * Math.PI * k / turns);
                const now = follow();
                if (k === turns) assert.deepEqual(now, first, `${id}, en ${turns}`);
            }
        }
    }
});

test('ida y vuelta por el mismo camino, relajando y tirando, vuelve a los mismos números', () => {
    for (const id of NUMBERED) {
        for (const isPulled of [false, true]) {
            const session = new KnotSession();
            session.load(id);
            const {knot} = session, radius = knot.radius(), path = [knot.positions.slice()];
            for (let k = 1; k <= 80; k++) {
                const reach = 2 * radius * Math.sin(k * Math.PI / 20);
                if (isPulled) session.grab(0, [reach, radius * Math.cos(k / 9), reach / 2]);
                session.advance(6, Infinity);
                path.push(knot.positions.slice());
            }
            // Se vuelve mirando otros momentos: un error no se deshace solo
            const route = [...path, ...path.filter((_, k) => k % 2 === 0).reverse()];
            knot.positions.set(route[0]);
            const follow = followers(knot, id), first = follow();
            let last = first;
            for (const positions of route) {
                knot.positions.set(positions);
                last = follow();
            }
            assert.deepEqual(last, first, `${id}${isPulled ? ', tirando' : ''}`);
        }
    }
});

test('con otro nudo u otro N empieza de nuevo, y sin equilibrio no hay números', () => {
    const [trefoil, circle] = ['trefoil', 'tangledCircle'].map((id) => buildKnot(catalogEntry(id)));
    const follower = new EquilibriumFollower([0, 0, 1]);
    assert.ok(follower.follow(trefoil, 3).front);
    assert.deepEqual(follower.follow(circle, 3), {front: null, back: null});
    assert.deepEqual(follower.follow(trefoil, 5), {front: null, back: null});
    assert.ok(follower.follow(trefoil, 3).back);
});
