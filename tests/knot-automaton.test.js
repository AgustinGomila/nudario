import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildKnot, catalogEntry} from '../src/core/knots/catalog.js';
import {alexanderPolynomial, knotDeterminant, polynomialAt} from '../src/core/topology/alexander.js';
import {alexanderSteps} from '../src/core/topology/alexander-steps.js';
import {COLORS, threeColorings} from '../src/core/topology/coloring.js';
import {simplestView} from '../src/core/topology/crossings.js';
import {arcRelations} from '../src/core/topology/diagram.js';
import {COLORING_T, KnotAutomaton, RepairOrder} from '../src/core/topology/knot-automaton.js';
import {ALEXANDER_T, moduliOf, startingValues} from '../src/ui/automaton-bench.js';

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

/** Todo lo que se puede elegir en el banco: nudo, t y N. */
const CASES = Object.keys(KNOTS).flatMap((id) => {
    const {knot, diagram} = diagramOf(id), polynomial = alexanderPolynomial(knot);
    return [COLORING_T, ALEXANDER_T[id]].flatMap((t) => Object.values(moduliOf(polynomial, t))
        .filter((n) => n !== null).map((n) => ({id, t, n, diagram, name: `${id}, t = ${t}, N = ${n}`})));
});

/**
 * Todos los estados con el arco 0 en 0: sumar lo mismo a todos los arcos no cambia nada.
 * Da cuántos equilibrios hay, y desde cuántos estados no se puede llegar a ninguno.
 */
function explore({relations, arcCount}, n, t = COLORING_T) {
    const inverse = Array.from({length: n}, (_, k) => k).find((k) => ((t * k - 1) % n + n) % n === 0);
    const count = n ** (arcCount - 1), before = Array.from({length: count}, () => []);
    const reached = new Uint8Array(count), pending = [];
    const values = new Array(arcCount).fill(0);
    for (let code = 0; code < count; code++) {
        for (let arc = 1, rest = code; arc < arcCount; arc++, rest = Math.floor(rest / n)) values[arc] = rest % n;
        let balanced = true;
        for (const {sign, over, incoming, outgoing} of relations) {
            const factor = sign > 0 ? t : inverse, old = values[outgoing];
            const required = ((factor * values[incoming] + (1 - factor) * values[over]) % n + n) % n;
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
        const automaton = new KnotAutomaton(diagram, {modulus: COLORS, order: RepairOrder.RANDOM});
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

test('con la regla de Alexander, los hay justo cuando N y Δ(t) tienen un divisor común', () => {
    for (const id of Object.keys(KNOTS)) {
        const {knot, diagram} = diagramOf(id), polynomial = alexanderPolynomial(knot);
        for (const n of [2, 3, 4, 5, 6, 7, 8, 9, 11]) {
            if (n ** diagram.arcCount > 400000) continue;
            for (let t = 1 - n; t < n; t++) {
                if (gcd(Math.abs(t), n) !== 1) continue;
                const common = gcd(n, Math.abs(polynomialAt(polynomial, t)));
                assert.equal(explore(diagram, n, t).balancedCount > 1, common > 1, `${id}, t = ${t}, N = ${n}`);
            }
        }
    }
});

test('el autómata cumple en los mismos estados que la ecuación de cada cruce del polinomio', () => {
    for (const {id, diagram, n, t, name} of CASES) {
        const {knot, crossings} = diagramOf(id), random = seeded(5);
        const {relations} = alexanderSteps(knot, 0, simplestView(knot).direction);
        assert.equal(relations.length, crossings.length);
        const automaton = new KnotAutomaton(diagram, {modulus: n, t, order: RepairOrder.RANDOM, random});
        for (let k = 0; k < 200; k++) {
            automaton.scramble();
            const {values, broken} = automaton;
            assert.deepEqual(broken, relations.map(({over, right, left}) => (
                ((1 - t) * values[over] + t * values[right] - values[left]) % n !== 0)), name);
        }
    }
});

test('el banco ofrece N = |Δ(t)|, y al trébol t = −2 con N = 7', () => {
    const offered = CASES.filter(({t}) => t !== COLORING_T).map(({id, t, n}) => [id, t, n]);
    assert.deepEqual(offered, [['trefoil', -2, 7], ['figureEight', -2, 11], ['cinquefoil', 2, 11],
        ['sixThree', 2, 7], ['tangledCircle', 2, 5]]);
    const {diagram} = diagramOf('trefoil');
    assert.throws(() => new KnotAutomaton(diagram, {modulus: 4, t: 2, order: RepairOrder.FIXED}), RangeError);
});

test('desde cualquier estado del banco se puede llegar al equilibrio', () => {
    for (const {diagram, n, t, name} of CASES) assert.equal(explore(diagram, n, t).stuck, 0, name);
    // Pero no vale en general: por eso el banco no lo ofrece
    assert.ok(explore(diagramOf('trefoil').diagram, 5, -2).stuck > 0);
});

test('al azar, los del banco se equilibran, y el círculo enredado con un solo número', () => {
    for (const {id, diagram, n, t, name} of CASES) {
        const automaton = new KnotAutomaton(diagram, {modulus: n, t, order: RepairOrder.RANDOM, random: seeded(7)});
        for (let run = 0; run < 100; run++) {
            automaton.scramble();
            while (!automaton.finished && automaton.steps < MANY_STEPS) automaton.step();
            assert.ok(automaton.balanced && automaton.period === null, name);
            assert.equal(automaton.step(), null);
            if (id === 'tangledCircle') assert.ok(automaton.singleValue);
        }
    }
});

test('cada paso corrige un solo arco, y con el orden fijo es el del primer cruce que no cumple', () => {
    const {diagram} = diagramOf('sixThree'), random = seeded(3);
    const automaton = new KnotAutomaton(diagram, {modulus: 13, order: RepairOrder.FIXED, random});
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
        const {diagram} = diagramOf(id), order = RepairOrder.FIXED;
        const automaton = new KnotAutomaton(diagram, {modulus: n, order});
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
