/** La enciclopedia: que cada entrada sea la que dice, y que ninguna falte ni se repita. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {Relaxer} from '../src/core/dynamics/relaxer.js';
import {buildKnot, CATALOG} from '../src/core/knots/catalog.js';
import {ENCYCLOPEDIA} from '../src/core/knots/encyclopedia.js';
import {findEntry} from '../src/core/knots/entries.js';
import {closedBraid} from '../src/core/knots/generators.js';
import {table} from '../src/core/knots/identify.js';
import {Knot} from '../src/core/knots/knot.js';
import {conway} from '../src/core/knots/tangles.js';
import {alexanderPolynomial, normalize} from '../src/core/topology/alexander.js';
import {findCrossings, simplestView} from '../src/core/topology/crossings.js';
import {invariantsOf} from '../src/core/topology/invariants.js';
import {jonesPolynomial} from '../src/core/topology/jones.js';
import {DRAWN_STEPS} from '../src/ui/encyclopedia-page.js';
import {jonesText} from '../src/ui/polynomial-text.js';
import {knotText} from '../src/ui/knot-text.js';

/** Determinantes publicados, en el orden de las tablas. */
const DETERMINANTS = {
    3: [3], 4: [5], 5: [5, 7], 6: [9, 11, 13], 7: [7, 11, 13, 15, 17, 19, 21],
    8: [13, 17, 17, 19, 21, 23, 23, 25, 25, 27, 27, 29, 29, 31, 33, 35, 37, 45, 3, 9, 15],
};
/** Símbolos de los nudos iguales a su espejo, y de los no alternantes. */
const MIRRORED = ['0₁', '4₁', '6₃', '8₃', '8₉', '8₁₂', '8₁₇', '8₁₈'];
const NOT_ALTERNATING = ['6³₃', '7²₇', '7²₈', '8₁₉', '8₂₀', '8₂₁'];
/** Desde donde se dibujan los diagramas. */
const FRONT = [0.0001, 0.0002, 1];

const items = ENCYCLOPEDIA.map((entry) => {
    const knot = buildKnot(entry);
    return {entry, knot, invariants: invariantsOf(knot, entry.crossings)};
});
const jones = (knot) => jonesPolynomial(knot, simplestView(knot).crossings);

test('el polinomio de Jones de nudos conocidos, y de su espejo', () => {
    const right = Knot.fromCurves(closedBraid(2, [1, 1, 1]), 120);
    const left = Knot.fromCurves(closedBraid(2, [-1, -1, -1]), 120);
    const sign = findCrossings(right, FRONT)[0].sign;
    // El trébol derecho, de cruces positivos, es t + t³ − t⁴
    const [positive, negative] = sign > 0 ? [right, left] : [left, right];
    assert.equal(jonesText(jones(positive)), 't + t³ − t⁴');
    assert.equal(jonesText(jones(negative)), '−t⁻⁴ + t⁻³ + t⁻¹');
    assert.match(jonesText(jones(Knot.fromCurves(conway('2'), 100))), /^(−s⁻⁵ − s⁻¹|−s − s⁵), con s = √t$/);
});

test('están todos: la cantidad de cada grupo es la conocida', () => {
    const count = (components) => Object.groupBy(ENCYCLOPEDIA.filter((e) => e.components === components),
        (e) => e.crossings);
    const sizes = (groups) => Object.fromEntries(Object.entries(groups).map(([n, group]) => [n, group.length]));
    assert.deepEqual(sizes(count(1)), {0: 1, 3: 1, 4: 1, 5: 2, 6: 3, 7: 7, 8: 21});
    assert.deepEqual(sizes(count(2)), {2: 1, 4: 1, 5: 1, 6: 3, 7: 8});
    assert.deepEqual(sizes(count(3)), {6: 3, 7: 1});
});

test('cada curva tiene las cuerdas que dice y ni un cruce de más', () => {
    for (const {entry, knot} of items) {
        assert.equal(knot.components.length, entry.components, entry.symbol);
        assert.equal(findCrossings(knot, FRONT).length, entry.crossings, entry.symbol);
    }
});

test('no hay dos iguales, tampoco como imagen en el espejo', () => {
    const seen = new Map();
    for (const {entry, invariants: {jones: {coefficients}}} of items) {
        const key = [coefficients.join(), coefficients.toReversed().join()].sort()[0];
        assert.ok(!seen.has(key), `${entry.symbol} y ${seen.get(key)}`);
        seen.set(key, entry.symbol);
    }
});

test('los invariantes son los publicados', () => {
    for (const {entry, invariants} of items) {
        if (entry.components === 1 && entry.crossings > 0) {
            assert.equal(invariants.determinant, DETERMINANTS[entry.crossings][entry.order - 1], entry.symbol);
        }
        if (entry.components === 1) assert.equal(invariants.mirrored, MIRRORED.includes(entry.symbol), entry.symbol);
        assert.equal(invariants.alternating, !NOT_ALTERNATING.includes(entry.symbol), entry.symbol);
        // |V(−1)| también es el determinante
        const {coefficients} = invariants.jones;
        assert.equal(Math.abs(coefficients.reduce((sum, c, k) => sum + (k % 2 ? -c : c), 0)), invariants.determinant,
            entry.symbol);
    }
});

test('los del catálogo son los mismos que en la enciclopedia', () => {
    for (const {entry, invariants} of items.filter((item) => item.entry.known)) {
        const {alexander} = CATALOG.find(({id}) => id === entry.known);
        assert.deepEqual(normalize(invariants.alexander), alexander, entry.symbol);
    }
    assert.equal(items.filter(({entry}) => entry.known).length, CATALOG.length - 1);
});

test('relajarlos para dibujarlos no los cambia ni les agrega cruces', () => {
    for (const {entry, invariants} of items) {
        const knot = buildKnot(entry), relaxer = new Relaxer(knot);
        for (let k = 0; k < DRAWN_STEPS; k++) relaxer.step();
        const crossings = findCrossings(knot, FRONT);
        assert.equal(crossings.length, entry.crossings, entry.symbol);
        assert.deepEqual(jonesPolynomial(knot, crossings), invariants.jones, entry.symbol);
    }
});

test('se abren en la app, con nombre, y siguen siendo el mismo nudo', () => {
    const session = new KnotSession();
    for (const {entry} of items) {
        session.load(entry.id);
        session.advance(30, Infinity, () => 0);
        assert.ok(session.measure().intact, entry.symbol);
        assert.ok(knotText(entry).name && knotText(entry).note, entry.symbol);
    }
    assert.equal(findEntry('nudo-9-1'), null);
    assert.throws(() => session.load('nudo-9-1'), /desconocido/);
});

test('lo que dice la página de teoría', () => {
    const invariants = (symbol) => items.find(({entry}) => entry.symbol === symbol).invariants;
    // 10₁₃₂, como trenza: comparte los dos polinomios con el 5₁, o con su espejo
    const perplexing = Knot.fromCurves(closedBraid(4, [1, 1, 1, -2, -1, -1, -2, -3, 2, -3, -3]), 400);
    assert.deepEqual(alexanderPolynomial(perplexing), invariants('5₁').alexander);
    const texts = [perplexing, perplexing.mirrored()].map((knot) => jonesText(jones(knot)));
    assert.ok(texts.includes(jonesText(invariants('5₁').jones)), texts.join('; '));
    // El 8₂₀ y dos tréboles atados: mismo polinomio de Alexander, distinto de Jones
    const trefoils = [...table()].filter(([, entries]) => entries.map(({symbol}) => symbol).join() === '3₁,3₁');
    assert.equal(trefoils.length, 2);
    for (const [key] of trefoils) assert.equal(key.split('|')[1], invariants('8₂₀').alexander.join());
    // La fracción de una notación de dos puentes: su numerador es el determinante
    for (const {entry, invariants: {determinant}} of items) {
        if (entry.crossings === 0 || !/^\d+$/.test(entry.notation)) continue;
        const [numerator] = [...entry.notation].map(Number).reduce(([n, d], digit) => [digit * n + d, n], [1, 0]);
        assert.equal(numerator, determinant, entry.symbol);
    }
    const alternating = items.filter(({entry}) => entry.components === 1 && entry.crossings < 8);
    assert.ok(alternating.every((item) => item.invariants.alternating) && alternating.length === 15);
});
