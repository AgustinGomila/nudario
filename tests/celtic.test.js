/** Nudos célticos: las cuerdas que salen de una grilla, y lo que la página de teoría dice de ellas. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
    celticDrawing, celticId, Layout, LIMITS, Mark, plainPattern, plainStrandCount, readCeltic, resized, spotsOf,
    symmetricSpots, withMark,
} from '../src/core/knots/celtic.js';
import {topologyOf, visitsOf} from '../src/core/knots/drawing.js';
import {celticEntry, findEntry} from '../src/core/knots/entries.js';
import {identify} from '../src/core/knots/identify.js';
import {alexanderOf, knotDeterminant} from '../src/core/topology/alexander.js';
import {jonesPolynomial} from '../src/core/topology/jones.js';
import {identityText, knotText} from '../src/ui/knot-text.js';
import {STRINGS} from '../src/ui/strings.js';

const range = ([from, to]) => Array.from({length: to - from + 1}, (_, k) => from + k);
/** Todas las grillas posibles, sin muros. */
const PLAIN = Object.values(Layout).flatMap((layout) => range(LIMITS[layout].columns)
    .flatMap((columns) => range(LIMITS[layout].rows).map((rows) => plainPattern(layout, columns, rows))));
const nameOf = ({layout, columns, rows}) => `${layout} ${columns}×${rows}`;

/** Al azar, pero siempre los mismos. */
function randomizer(seed) {
    let state = seed;
    return () => (state = (state * 48271) % 2147483647) / 2147483647;
}

/** La trama con muros al azar en una parte de sus lugares. */
function walled(pattern, random) {
    const share = random();
    return {...pattern, marks: pattern.marks.map(() => (random() < share ? 1 + Math.floor(2 * random()) : 0))};
}

function assertAlternating({curves, crossings}, name) {
    curves.forEach((_, c) => {
        const visits = visitsOf(crossings, c);
        visits.forEach(({over}, i) => assert.notEqual(over, visits[(i + 1) % visits.length].over, name));
    });
}

test('sin muros, las cuerdas son las del máximo común divisor, y se alternan', () => {
    for (const pattern of PLAIN) {
        const drawing = celticDrawing(pattern);
        assert.equal(drawing.curves.length, plainStrandCount(pattern), nameOf(pattern));
        assert.equal(drawing.crossings.length, pattern.marks.length, nameOf(pattern));
        assertAlternating(drawing, nameOf(pattern));
    }
    assert.equal(plainStrandCount(plainPattern(Layout.PANEL, 4, 3)), 1);
    assert.equal(plainStrandCount(plainPattern(Layout.PANEL, 4, 4)), 4);
});

test('con un solo anillo salen el trébol, el nudo de Salomón y el 5₁', () => {
    const symbols = [3, 4, 5].map((sectors) => {
        const drawing = celticDrawing(plainPattern(Layout.WHEEL, sectors, 1));
        return identify(drawing.curves.length, topologyOf(drawing))[0].entries.map(({symbol}) => symbol);
    });
    assert.deepEqual(symbols, [['3₁'], ['4²₁'], ['5₁']]);
});

test('con cualquier muro se alternan, y se pueden armar en 3D', () => {
    const random = randomizer(7);
    for (const plain of PLAIN) {
        for (let k = 0; k < 4; k++) {
            const pattern = walled(plain, random), drawing = celticDrawing(pattern), id = celticId(pattern);
            assert.equal(drawing.crossings.length, pattern.marks.filter((mark) => mark === Mark.CROSSING).length);
            assertAlternating(drawing, id);
            assert.ok(celticEntry(pattern), id);
        }
    }
});

test('un muro une dos cuerdas, parte una o deja la misma cantidad', () => {
    const changes = new Set();
    for (const pattern of PLAIN) {
        const count = celticDrawing(pattern).curves.length;
        for (const mark of [Mark.UPRIGHT, Mark.FLAT]) {
            const change = celticDrawing(withMark(pattern, [0], mark)).curves.length - count;
            assert.ok(Math.abs(change) <= 1, nameOf(pattern));
            changes.add(change);
        }
    }
    assert.deepEqual([...changes].sort((a, b) => a - b), [-1, 0, 1]);
});

test('los coeficientes de Alexander entran en su módulo, aun en la grilla más grande', () => {
    for (const pattern of PLAIN) {
        const drawing = celticDrawing(pattern), knot = {components: drawing.curves}, crossings = topologyOf(drawing);
        const {coefficients} = jonesPolynomial(knot, crossings);
        // En uno alternante, los dos dan el determinante
        assert.equal(knotDeterminant(alexanderOf(knot, crossings)),
            coefficients.reduce((sum, c) => sum + Math.abs(c), 0), nameOf(pattern));
    }
});

test('la dirección guarda la trama, y una mal escrita no se lee', () => {
    const random = randomizer(11);
    for (const plain of PLAIN) {
        const pattern = walled(plain, random);
        assert.deepEqual(readCeltic(celticId(pattern)), pattern);
    }
    const id = celticId(plainPattern(Layout.WHEEL, 3, 1));
    assert.equal(id, 'celtico-rueda-3x1-000');
    for (const wrong of ['celtico-rueda-3x1-00', 'celtico-rueda-3x1-003', 'celtico-rueda-2x1-00',
        'celtico-panel-7x1-000000', 'celtico-panel-3x0-', 'celtico-otra-3x1-000', 'trefoil']) {
        assert.equal(readCeltic(wrong), null, wrong);
    }
    const entry = findEntry(id);
    assert.deepEqual([entry.symbol, knotText(entry).name], ['3₁', STRINGS.celtic.name]);
    assert.ok(entry.pattern && !entry.drawing);
});

test('los muros simétricos lo siguen siendo al cambiar el tamaño', () => {
    const isSymmetric = (pattern) => pattern.marks.every((mark, k) => (
        symmetricSpots(pattern, k).every((other) => pattern.marks[other] === mark)));
    const random = randomizer(5);
    for (const plain of PLAIN) {
        const k = Math.floor(random() * plain.marks.length);
        const pattern = withMark(plain, symmetricSpots(plain, k), Mark.FLAT);
        assert.ok(isSymmetric(pattern));
        assert.deepEqual(resized(pattern, plain.columns, plain.rows), pattern);
        const {columns, rows} = LIMITS[plain.layout];
        for (const width of columns) {
            for (const height of rows) {
                const other = resized(pattern, width, height);
                assert.equal(other.marks.length, spotsOf(other).length);
                assert.ok(isSymmetric(other), `${nameOf(plain)} → ${nameOf(other)}`);
            }
        }
    }
});

test('de muchas piezas sueltas se dice solo cuántas son', () => {
    const plain = plainPattern(Layout.PANEL, 6, 4);
    const entry = celticEntry(withMark(plain, plain.marks.map((_, k) => k), Mark.FLAT));
    assert.equal(identityText(entry.identity), STRINGS.identity.manyPieces(entry.identity.length));
});
