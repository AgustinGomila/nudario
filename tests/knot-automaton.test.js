import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildKnot, catalogEntry} from '../src/core/knots/catalog.js';
import {alexanderPolynomial, knotDeterminant} from '../src/core/topology/alexander.js';
import {COLORS, threeColorings} from '../src/core/topology/coloring.js';
import {simplestView} from '../src/core/topology/crossings.js';
import {arcRelations} from '../src/core/topology/diagram.js';
import {KnotAutomaton, RepairOrder} from '../src/core/topology/knot-automaton.js';
import {startingValues} from '../src/ui/automaton-bench.js';

/** Los del banco de la teoría, con su determinante. */
const KNOTS = {trefoil: 3, figureEight: 5, cinquefoil: 5, sixThree: 13, tangledCircle: 1};
/** Tope para un recorrido al azar: el más largo que se midió no llega a la décima parte. */
const MANY_STEPS = 20000;

function diagramOf(id) {
    const knot = buildKnot(catalogEntry(id)), {crossings} = simplestView(knot);
    return {knot, crossings, diagram: arcRelations(knot, crossings)};
}

/** Azar repetible (mulberry32). */
function seeded(seed) {
    let state = seed;
    return () => {
        state = (state + 0x6D2B79F5) | 0;
        let t = Math.imul(state ^ state >>> 15, 1 | state);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 2 ** 32;
    };
}

const casesOf = () => Object.entries(KNOTS)
    .flatMap(([id, determinant]) => [...new Set([COLORS, determinant])].filter((n) => n > 1).map((n) => [id, n]));

/**
 * Todos los estados con el arco 0 en 0: sumar lo mismo a todos los arcos no cambia nada.
 * Da cuántos equilibrios hay, y desde cuántos estados no se puede llegar a ninguno.
 */
function explore({relations, arcCount}, n) {
    const count = n ** (arcCount - 1), before = Array.from({length: count}, () => []);
    const reached = new Uint8Array(count), pending = [];
    const values = new Array(arcCount).fill(0);
    for (let code = 0; code < count; code++) {
        for (let arc = 1, rest = code; arc < arcCount; arc++, rest = Math.floor(rest / n)) values[arc] = rest % n;
        let balanced = true;
        for (const {over, incoming, outgoing} of relations) {
            const required = (2 * values[over] - values[incoming] + n) % n, old = values[outgoing];
            if (required === old) continue;
            balanced = false;
            values[outgoing] = required;
            let next = 0;
            for (let arc = arcCount - 1; arc > 0; arc--) next = next * n + (values[arc] - values[0] + n) % n;
            values[outgoing] = old;
            before[next].push(code);
        }
        if (balanced) {
            reached[code] = 1;
            pending.push(code);
        }
    }
    const balancedCount = pending.length;
    while (pending.length) {
        for (const code of before[pending.pop()]) {
            if (reached[code]) continue;
            reached[code] = 1;
            pending.push(code);
        }
    }
    return {balancedCount, stuck: count - reached.reduce((sum, r) => sum + r, 0)};
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

test('los determinantes son los que se esperan', () => {
    for (const [id, determinant] of Object.entries(KNOTS)) {
        assert.equal(knotDeterminant(alexanderPolynomial(diagramOf(id).knot)), determinant, id);
    }
});

test('con N = 3, en equilibrio es un coloreo con tres colores', () => {
    for (const id of Object.keys(KNOTS)) {
        const {knot, crossings, diagram} = diagramOf(id);
        const automaton = new KnotAutomaton(diagram, COLORS, RepairOrder.RANDOM);
        const colorings = new Set(threeColorings(knot, crossings).map((coloring) => coloring.join()));
        for (let code = 0; code < COLORS ** diagram.arcCount; code++) {
            const values = Array.from({length: diagram.arcCount},
                (_, arc) => Math.floor(code / COLORS ** arc) % COLORS);
            automaton.restart(values);
            assert.equal(automaton.balanced, colorings.has(values.join()), `${id} ${values}`);
        }
    }
});

test('hay equilibrios con más de un número justo cuando N y el determinante tienen un divisor común', () => {
    for (const [id, determinant] of Object.entries(KNOTS)) {
        for (const n of [2, 3, 4, 5, 6]) {
            const {diagram} = diagramOf(id);
            if (n ** diagram.arcCount > 400000) continue;
            assert.equal(explore(diagram, n).balancedCount > 1, gcd(n, determinant) > 1, `${id}, N = ${n}`);
        }
    }
});

test('desde cualquier estado del banco se puede llegar al equilibrio', () => {
    for (const [id, n] of casesOf()) assert.equal(explore(diagramOf(id).diagram, n).stuck, 0, `${id}, N = ${n}`);
});

test('al azar, los del banco se equilibran, y el círculo enredado con un solo número', () => {
    for (const [id, n] of casesOf()) {
        const automaton = new KnotAutomaton(diagramOf(id).diagram, n, RepairOrder.RANDOM, seeded(7));
        for (let run = 0; run < 100; run++) {
            automaton.scramble();
            while (!automaton.finished && automaton.steps < MANY_STEPS) automaton.step();
            assert.ok(automaton.balanced && automaton.period === null, `${id}, N = ${n}`);
            assert.equal(automaton.step(), null);
            if (id === 'tangledCircle') assert.ok(automaton.singleValue);
        }
    }
});

test('cada paso corrige un solo arco, y con el orden fijo es el del primer cruce que no cumple', () => {
    const {diagram} = diagramOf('sixThree'), automaton = new KnotAutomaton(diagram, 13, RepairOrder.FIXED, seeded(3));
    automaton.scramble();
    for (let k = 0; k < 50 && !automaton.balanced; k++) {
        const {values, broken} = automaton, crossing = automaton.step();
        assert.equal(crossing, broken.indexOf(true));
        const changed = automaton.values.flatMap((value, arc) => (value === values[arc] ? [] : [arc]));
        assert.deepEqual(changed, [diagram.relations[crossing].outgoing]);
    }
});

test('con el orden fijo y los números iniciales del banco, 5₁ con N = 3 entra en un ciclo de 6 pasos', () => {
    for (const [id, n, period] of [['cinquefoil', 3, 6], ['sixThree', 13, 48], ['cinquefoil', 5, null]]) {
        const {diagram} = diagramOf(id), automaton = new KnotAutomaton(diagram, n, RepairOrder.FIXED);
        automaton.restart(startingValues(diagram.arcCount));
        while (!automaton.finished) automaton.step();
        assert.equal(automaton.period, period, id);
        assert.equal(automaton.balanced, period === null, id);
        if (period === null) continue;
        // Sigue dando vueltas, y se detiene otra vez al completar una
        const {values, steps} = automaton;
        do automaton.step(); while (!automaton.finished);
        assert.deepEqual([automaton.values, automaton.steps - steps], [values, period]);
    }
});
