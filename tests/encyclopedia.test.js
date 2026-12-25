/** La enciclopedia: que cada entrada sea la que dice, y que ninguna falte ni se repita. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {Relaxer} from '../src/core/dynamics/relaxer.js';
import {buildKnot, CATALOG} from '../src/core/knots/catalog.js';
import {COMPOSITE_KNOTS} from '../src/core/knots/composite-knots.js';
import {ENCYCLOPEDIA} from '../src/core/knots/encyclopedia.js';
import {findEntry} from '../src/core/knots/entries.js';
import {closedBraid} from '../src/core/knots/generators.js';
import {identify, table} from '../src/core/knots/identify.js';
import {Knot} from '../src/core/knots/knot.js';
import {conway} from '../src/core/knots/tangles.js';
import {TORUS_KNOTS} from '../src/core/knots/torus-knots.js';
import {UNLINKS} from '../src/core/knots/unlinks.js';
import {alexanderPolynomial, normalize} from '../src/core/topology/alexander.js';
import {findCrossings, simplestView} from '../src/core/topology/crossings.js';
import {invariantsOf} from '../src/core/topology/invariants.js';
import {jonesPolynomial} from '../src/core/topology/jones.js';
import {COMPARED, repeatedOvers, roundedKnot} from '../src/ui/alternation-figure.js';
import {DRAWN_STEPS, ENTRIES_OF, Filter, filtered, Item, Kind, Primality} from '../src/ui/encyclopedia-page.js';
import {MAX_COLORS} from '../src/render/strand-color.js';
import {jonesText} from '../src/ui/polynomial-text.js';
import {knotText} from '../src/ui/knot-text.js';
import {ColorProperty} from '../src/ui/theme.js';

/** Determinantes publicados, en el orden de las tablas. */
const DETERMINANTS = {
    3: [3], 4: [5], 5: [5, 7], 6: [9, 11, 13], 7: [7, 11, 13, 15, 17, 19, 21],
    8: [13, 17, 17, 19, 21, 23, 23, 25, 25, 27, 27, 29, 29, 31, 33, 35, 37, 45, 3, 9, 15],
    9: [
        9, 15, 19, 21, 23, 27, 29, 31, 31, 33, 33, 35, 37, 37, 39, 39, 39, 41, 41, 41, 43, 43, 45, 45, 47, 47, 49, 51,
        51, 53, 55, 59, 61, 69, 27, 37, 45, 57, 55, 75, 49, 7, 13, 17, 23, 9, 27, 27, 25,
    ],
    10: [
        17, 23, 25, 27, 33, 37, 43, 29, 39, 45, 43, 47, 53, 57, 43, 47, 41, 55, 51, 35, 45, 49, 59, 55, 65, 61, 71, 53,
        63, 67, 57, 69, 65, 37, 49, 51, 53, 59, 61, 75, 71, 81, 73, 79, 89, 31, 41, 49, 59, 53, 67, 59, 73, 47, 61, 65,
        79, 65, 75, 85, 33, 45, 57, 51, 63, 75, 63, 57, 87, 67, 77, 73, 83, 63, 81, 57, 63, 69, 61, 71, 85, 63, 83, 87,
        57, 85, 81, 101, 99, 77, 73, 89, 67, 71, 91, 93, 87, 81, 81, 65, 85, 73, 75, 77, 91, 75, 93, 63, 85, 83, 77, 87,
        111, 93, 109, 95, 103, 97, 101, 105, 115, 105, 121, 1, 11, 19, 29, 11, 25, 17, 31, 5, 19, 23, 37, 15, 25, 35, 3,
        9, 21, 15, 27, 39, 3, 33, 27, 31, 41, 29, 43, 11, 1, 13, 25, 35, 49, 45, 39, 21, 5, 35, 51, 45, 39,
    ],
};
/** Ídem, los géneros: una cifra por nudo. */
const GENERA = {
    8: '131232323322222333322', 9: '4132132232322223322323232333333333132223223221322',
    10: '141243234223233242323332333232232222223333333444333323233233342433223333323333433433433333'
        + '433433234423343433433433343432334433332222232223423332222333343333333332322',
};
/** Cuántos hay de cada cantidad de cruces, por cantidad de cuerdas. */
const COUNTS = {
    1: {0: 1, 3: 1, 4: 1, 5: 2, 6: 3, 7: 7, 8: 21, 9: 49, 10: 165},
    2: {2: 1, 4: 1, 5: 1, 6: 3, 7: 8, 8: 16, 9: 61}, 3: {6: 3, 7: 1, 8: 10, 9: 21}, 4: {8: 3, 9: 1},
};
/** Símbolos de los iguales a su espejo: nudos y enlaces. */
const MIRRORED = [
    '0₁', '4₁', '6₃', '8₃', '8₉', '8₁₂', '8₁₇', '8₁₈', '10₁₇', '10₃₃', '10₃₇', '10₄₃', '10₄₅', '10₇₉', '10₈₁', '10₈₈',
    '10₉₉', '10₁₀₉', '10₁₁₅', '10₁₁₈', '10₁₂₃', '2²₁', '6²₂', '6³₂', '8²₈', '8³₄', '8³₆', '8⁴₃', '9²₆₁',
];
/** Por cuerdas y cruces, el primero que no es alternante: en las tablas van al final. */
const FIRST_NOT_ALTERNATING = {
    1: {8: 19, 9: 42, 10: 124}, 2: {7: 7, 8: 15, 9: 43}, 3: {6: 3, 8: 7, 9: 13}, 4: {8: 2},
};
/** Los únicos con los mismos polinomios de Alexander y de Jones, y en un enlace, los mismos números de enlace. */
const ALIKE = ['5₁ 10₁₃₂', '8₈ 10₁₂₉', '8₁₆ 10₁₅₆', '9²₁₂ 9²₃₄', '10₂₅ 10₅₆', '10₄₀ 10₁₀₃'];
/** Desde donde se dibujan los diagramas. */
const FRONT = [0.0001, 0.0002, 1];

const items = ENCYCLOPEDIA.map((entry) => {
    const knot = buildKnot(entry);
    return {entry, knot, invariants: invariantsOf(knot, entry)};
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
    for (const [components, expected] of Object.entries(COUNTS)) {
        const entries = ENCYCLOPEDIA.filter((e) => e.components === Number(components));
        const groups = Object.groupBy(entries, (e) => e.crossings);
        const sizes = Object.fromEntries(Object.entries(groups).map(([n, group]) => [n, group.length]));
        assert.deepEqual(sizes, expected, components);
    }
    assert.equal(new Set(ENCYCLOPEDIA.map(({id}) => id)).size, ENCYCLOPEDIA.length);
});

test('cada curva tiene las cuerdas que dice y ni un cruce de más', () => {
    for (const {entry, knot} of items) {
        assert.equal(knot.components.length, entry.components, entry.symbol);
        assert.equal(findCrossings(knot, FRONT).length, entry.crossings, entry.symbol);
    }
});

test('no hay dos iguales, tampoco como imagen en el espejo', () => {
    const seen = new Map(), alike = [];
    for (const {entry, invariants: {alexander, linking, jones: {coefficients}}} of items) {
        const sides = [coefficients.join(), coefficients.toReversed().join()].sort()[0];
        const other = entry.components > 1 ? linking.map(Math.abs).sort() : normalize(alexander);
        const key = [entry.components, other, sides];
        if (seen.has(key.join('|'))) alike.push(`${seen.get(key.join('|'))} ${entry.symbol}`);
        seen.set(key.join('|'), entry.symbol);
    }
    // A estos los distinguen otros invariantes, o necesitar distinta cantidad de cruces
    assert.deepEqual(alike.sort(), ALIKE.toSorted());
});

test('los invariantes son los publicados', () => {
    for (const {entry, invariants} of items) {
        const {components, crossings, order, symbol} = entry;
        if (components === 1 && crossings > 0) {
            assert.equal(invariants.determinant, DETERMINANTS[crossings][order - 1], symbol);
            if (GENERA[crossings]) assert.equal(invariants.genus, Number(GENERA[crossings][order - 1]), symbol);
        }
        assert.equal(invariants.mirrored, MIRRORED.includes(symbol), symbol);
        const first = FIRST_NOT_ALTERNATING[components][crossings] ?? Infinity;
        assert.equal(invariants.alternating, order < first, symbol);
        // |V(−1)| también es el determinante
        const {coefficients} = invariants.jones;
        assert.equal(Math.abs(coefficients.reduce((sum, c, k) => sum + (k % 2 ? -c : c), 0)), invariants.determinant,
            symbol);
    }
});

test('la notación de Conway es la del nudo de cada código, y los puentes, los de su diagrama', () => {
    let compared = 0;
    for (const {entry, invariants} of items) {
        if (!entry.crossingList) continue;
        assert.equal(bridgesUpTo(entry.crossingList(), 4), entry.bridges, entry.symbol);
        // conway() no arma los que llevan dos «+», ni los que parten de un poliedro o de un producto
        if (!/^[\d,-]+\+?$/.test(entry.notation)) continue;
        const knot = Knot.fromCurves(conway(entry.notation), entry.vertices), ours = invariants.jones.coefficients;
        const {coefficients} = jonesPolynomial(knot, findCrossings(knot, FRONT));
        assert.ok([ours.join(), ours.toReversed().join()].includes(coefficients.join()), entry.symbol);
        compared++;
    }
    assert.equal(compared, 209);
});

/**
 * Los puentes de un diagrama, por su número de Wirtinger (Blair, Kjuchukova, Velazquez y Villanueva): de cuántos arcos
 * hay que partir para llegar a todos, pasando de uno al que sigue si el de arriba ya está.
 */
function bridgesUpTo({components, crossings}, most) {
    const over = [], ends = [];
    let arcCount = 0;
    for (const passes of components) {
        const unders = crossings.filter(({under}) => passes.includes(under)).length, first = arcCount;
        let arc = 0;
        for (const pass of passes) {
            const k = crossings.findIndex((c) => c.over === pass || c.under === pass);
            if (crossings[k].over === pass) over[k] = first + arc % unders;
            else ends[k] = [first + arc % unders, first + ++arc % unders];
        }
        arcCount += unders;
    }
    const reachesAll = (start) => {
        const reached = new Set(start);
        for (let before = 0; before < reached.size;) {
            before = reached.size;
            ends.forEach(([a, b], k) => {
                if (reached.has(over[k]) && (reached.has(a) || reached.has(b))) reached.add(a).add(b);
            });
        }
        return reached.size === arcCount;
    };
    const choices = (count, from = 0) => (count === 0 ? [[]] : Array.from({length: arcCount - from}, (_, i) => from + i)
        .flatMap((arc) => choices(count - 1, arc + 1).map((rest) => [arc, ...rest])));
    return Array.from({length: most}, (_, k) => k + 1).find((count) => choices(count).some(reachesAll));
}

test('cada tórico tiene los cruces y las cuerdas que dice, y es el que figura en las tablas', () => {
    // Todos los de hasta 60 cruces: por p, de q = p hasta 60 / (p − 1)
    assert.deepEqual(Object.values(Object.groupBy(TORUS_KNOTS, (e) => e.torus[0])).map(({length}) => length),
        [59, 28, 17, 11, 7, 4, 1]);
    const keyOf = ({linking, jones: {coefficients}}) => [linking.map(Math.abs),
        [coefficients.join(), coefficients.toReversed().join()].sort()[0]].join('|');
    for (const entry of TORUS_KNOTS) {
        const {torus: [p, q], components, symbol} = entry, knot = buildKnot(entry);
        const invariants = invariantsOf(knot, entry);
        assert.equal(knot.components.length, components, symbol);
        assert.equal(findCrossings(knot, FRONT).length, entry.crossings, symbol);
        assert.equal(invariants.genus, ((p - 1) * (q - 1) - components + 1) / 2, symbol);
        assert.equal(invariants.alternating, p === 2, symbol);
        // De las tablas, el que necesita los mismos cruces: el 10₁₃₂ comparte los polinomios del 5₁
        const same = items.find((item) => item.entry.crossings === entry.crossings
            && item.entry.components === components && keyOf(item.invariants) === keyOf(invariants));
        assert.equal(entry.same, same?.entry.symbol ?? null, symbol);
    }
});

test('los círculos sueltos no se cruzan, y tienen los invariantes que les tocan', () => {
    assert.deepEqual(UNLINKS.map(({symbol}) => symbol), ['0²₁', '0³₁', '0⁴₁', '0⁵₁']);
    const session = new KnotSession();
    for (const entry of UNLINKS) {
        const {components, symbol} = entry, knot = buildKnot(entry), invariants = invariantsOf(knot, entry);
        assert.equal(knot.components.length, components, symbol);
        assert.equal(findCrossings(knot, FRONT).length, 0, symbol);
        // Jones: (−s − 1/s) por cada círculo después del primero. Con tres colores, cada uno va del que quiera
        const {coefficients} = invariants.jones;
        assert.equal(Math.abs(coefficients.reduce((sum, c) => sum + c, 0)), 2 ** (components - 1), symbol);
        assert.equal(invariants.colorings, 3 ** components, symbol);
        assert.ok(invariants.alternating && invariants.mirrored && invariants.genus === 0, symbol);
        assert.ok(invariants.alexander.length === 0 && invariants.determinant === 0, symbol);
        const [{unlinked}, ...others] = identify(components, []);
        assert.ok(!unlinked && others.length === components - 1, symbol);
        session.load(entry.id);
        session.advance(300, Infinity, () => 0);
        assert.ok(session.measure().intact && session.knot.positions.every(Number.isFinite), symbol);
        assert.equal(findCrossings(session.knot, FRONT).length, 0, symbol);
        assert.ok(knotText(entry).name.includes(symbol) && knotText(entry).note.includes(components), symbol);
    }
});

test('los compuestos: están todos, sin repetir, y cada uno es la suma que dice', () => {
    const sizes = Object.entries(Object.groupBy(COMPOSITE_KNOTS, (e) => e.crossings)).map(([n, g]) => [n, g.length]);
    // Los de ocho, en OEIS A086825: 26 en total, menos los 21 primos
    assert.deepEqual(Object.fromEntries(sizes), {6: 2, 7: 1, 8: 5, 9: 9, 10: 25});
    const jonesOf = new Map(items.map(({entry, invariants}) => [entry.symbol, invariants.jones]));
    const seen = new Set(), mirrored = [];
    for (const entry of COMPOSITE_KNOTS) {
        const {symbol} = entry, knot = buildKnot(entry), crossings = findCrossings(knot, FRONT);
        const invariants = invariantsOf(knot, entry), {lowest, coefficients} = invariants.jones;
        assert.deepEqual([knot.components.length, crossings.length], [1, entry.crossings], symbol);
        assert.ok(repeatedOvers(knot).length === 0 && invariants.alternating, symbol);
        assert.equal(bridgesUpTo(entry.crossingList(), 4), entry.bridges, symbol);
        // El polinomio de Jones es el producto de los de sus partes: distingue cuál de las dos imágenes va
        const product = symbol.split(' + ').reduce((total, part) => {
            const {lowest: low, coefficients: own} = jonesOf.get(part.replace('*', ''));
            // `lowest` va en mitades
            return times(total, !part.endsWith('*') ? {lowest: low, coefficients: own}
                : {lowest: 2 - low - 2 * own.length, coefficients: own.toReversed()});
        }, {lowest: 0, coefficients: [1]});
        assert.deepEqual({lowest, coefficients}, product, symbol);
        // Y al dibujarlo a mano, la app lo reconoce como la suma de los mismos
        const [{entries, others}] = identify(1, crossings), parts = symbol.replaceAll('*', '');
        assert.ok([entries, ...others].some((found) => found.map((e) => e.symbol).join(' + ') === parts), symbol);
        const sides = [coefficients.join(), coefficients.toReversed().join()].sort()[0];
        seen.add([normalize(invariants.alexander), sides].join('|'));
        if (invariants.mirrored) mirrored.push(symbol);
    }
    assert.equal(seen.size, COMPOSITE_KNOTS.length);
    assert.deepEqual(mirrored.sort(), ['3₁ + 3₁*', '3₁ + 3₁* + 4₁', '4₁ + 4₁', '4₁ + 6₃', '5₁ + 5₁*', '5₂ + 5₂*']);
});

/** El producto de dos polinomios de Jones. */
function times(a, b) {
    const coefficients = Array(a.coefficients.length + b.coefficients.length - 1).fill(0);
    a.coefficients.forEach((x, i) => b.coefficients.forEach((y, j) => {
        coefficients[i + j] += x * y;
    }));
    return {lowest: a.lowest + b.lowest, coefficients};
}

test('cada cuerda tiene su color, y el dibujo 3D repite cuando repite la página', () => {
    const most = Math.max(...Object.values(ENTRIES_OF).flat().map(({components}) => components));
    assert.equal(most, 8);
    assert.ok(ColorProperty.STRANDS.length >= most && ColorProperty.STRANDS.length === MAX_COLORS);
    assert.equal(new Set(ColorProperty.STRANDS).size, MAX_COLORS);
});

test('los filtros del catálogo', () => {
    const count = (kind, chosen) => filtered(ENTRIES_OF[kind].map((entry) => new Item(entry)),
        new Map(Object.entries(chosen))).length;
    assert.equal(count(Kind.KNOTS, {}), 292);
    assert.equal(count(Kind.LINKS, {}), 134);
    for (const [value, expected] of [[Primality.PRIME, 249], [Primality.COMPOSITE, 42], [Primality.NEITHER, 1]]) {
        assert.equal(count(Kind.KNOTS, {[Filter.PRIME]: value}), expected);
    }
    assert.equal(count(Kind.LINKS, {[Filter.PRIME]: Primality.PRIME}), 130);
    assert.equal(count(Kind.LINKS, {[Filter.PRIME]: Primality.NEITHER}), UNLINKS.length);
    assert.equal(count(Kind.TORI, {[Filter.PRIME]: Primality.PRIME}), TORUS_KNOTS.length);
    assert.equal(count(Kind.KNOTS, {[Filter.CROSSINGS]: 10, [Filter.PRIME]: Primality.PRIME}), 165);
    assert.equal(count(Kind.KNOTS, {[Filter.CROSSINGS]: 10, [Filter.ALTERNATING]: 1}), 42);
    assert.equal(count(Kind.KNOTS, {[Filter.CROSSINGS]: 9, [Filter.ALTERNATING]: 1}), 8);
    // El círculo también es igual a su espejo, y seis compuestos
    assert.equal(count(Kind.KNOTS, {[Filter.MIRROR]: 0}), 27);
    assert.equal(count(Kind.KNOTS, {[Filter.MIRROR]: 0, [Filter.PRIME]: Primality.PRIME}), 20);
    // Se colorean los que tienen determinante múltiplo de 3
    const multiples = Object.values(DETERMINANTS).flat().filter((d) => d % 3 === 0).length;
    assert.equal(count(Kind.KNOTS, {[Filter.TRICOLOR]: 0, [Filter.PRIME]: Primality.PRIME}), multiples);
    // T(5, q) con q de 6 a 14, sin el 10
    assert.equal(count(Kind.TORI, {[Filter.BRIDGES]: 5, [Filter.COMPONENTS]: 1}), 8);
});

test('en la figura de alternancia, solo el 8₁₉ repite', () => {
    assert.deepEqual(COMPARED.map((symbol) => repeatedOvers(roundedKnot(symbol)).length > 0), [false, true]);
});

test('los del catálogo son los mismos que en la enciclopedia', () => {
    for (const {entry, invariants} of items.filter((item) => item.entry.known)) {
        const {alexander} = CATALOG.find(({id}) => id === entry.known);
        assert.deepEqual(normalize(invariants.alexander), alexander, entry.symbol);
    }
    // Faltan el círculo enredado, que es otra forma del círculo, y la cadena brunniana, que no está en las tablas
    const listed = CATALOG.filter(({id, symbol}) => symbol && id !== 'tangledCircle');
    assert.equal(items.filter(({entry}) => entry.known).length, listed.length);
});

test('relajarlos para dibujarlos no los cambia ni les agrega cruces', () => {
    const composites = COMPOSITE_KNOTS.map((entry) => ({entry, invariants: invariantsOf(buildKnot(entry), entry)}));
    for (const {entry, invariants} of [...items, ...composites].filter((item) => !item.entry.round)) {
        const knot = buildKnot(entry), relaxer = new Relaxer(knot);
        for (let k = 0; k < DRAWN_STEPS; k++) relaxer.step();
        const crossings = findCrossings(knot, FRONT);
        assert.equal(crossings.length, entry.crossings, entry.symbol);
        assert.deepEqual(jonesPolynomial(knot, crossings), invariants.jones, entry.symbol);
    }
});

test('se abren en la app, con nombre, y siguen siendo el mismo nudo', () => {
    const session = new KnotSession();
    // De los que tienen código alcanza con uno de cada diez: los demás se arman igual
    const opened = [...items.map(({entry}) => entry), ...COMPOSITE_KNOTS, ...TORUS_KNOTS]
        .filter(({round}, k) => !round || k % 10 === 0);
    for (const entry of opened) {
        session.load(entry.id);
        session.advance(30, Infinity, () => 0);
        assert.ok(session.measure().intact, entry.symbol);
        assert.ok(knotText(entry).name && knotText(entry).note, entry.symbol);
    }
    assert.equal(findEntry('knot-11-1'), null);
    assert.throws(() => session.load('knot-11-1'), /desconocido/);
});

test('lo que dice la página de teoría', () => {
    const invariants = (symbol) => items.find(({entry}) => entry.symbol === symbol).invariants;
    // 10₁₃₂, como trenza: comparte los dos polinomios con el 5₁, o con su espejo
    const perplexing = Knot.fromCurves(closedBraid(4, [1, 1, 1, -2, -1, -1, -2, -3, 2, -3, -3]), 400);
    assert.deepEqual(alexanderPolynomial(perplexing), invariants('5₁').alexander);
    const texts = [perplexing, perplexing.mirrored()].map((knot) => jonesText(jones(knot)));
    assert.ok(texts.includes(jonesText(invariants('5₁').jones)), texts.join('; '));
    // El 8₁₉ necesita ocho cruces, y su polinomio de Jones se extiende cinco
    assert.equal(invariants('8₁₉').jones.coefficients.length - 1, 5);
    // El 8₂₀ y dos tréboles atados: mismo polinomio de Alexander, distinto de Jones
    const trefoils = [...table()].filter(([, [entries]]) => entries.map(({symbol}) => symbol).join() === '3₁,3₁');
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
