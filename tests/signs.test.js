import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {buildKnot, CATALOG, catalogEntry} from '../src/core/knots/catalog.js';
import {Knot} from '../src/core/knots/knot.js';
import {findCrossings, linkingNumbers, signedCrossings} from '../src/core/topology/crossings.js';
import {buildDiagram} from '../src/core/topology/diagram.js';
import {arrowStrokes, SIGN_COLOR, signStrokes} from '../src/render/diagram-marks.js';
import {STROKE_FLOATS} from '../src/render/diagram-strokes.js';
import {STRINGS} from '../src/ui/strings.js';

const DIRECTIONS = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1], [-0.4, 0.8, 0.5]];

test('en un enlace la suma de signos es el doble del número de enlace, desde cualquier lado', () => {
    for (const entry of CATALOG) {
        const knot = buildKnot(entry), count = knot.components.length;
        if (count === 1) continue;
        const [first, ...others] = DIRECTIONS.map((d) => {
            const crossings = findCrossings(knot, d), numbers = linkingNumbers(crossings, count);
            assert.equal(numbers.length, count * (count - 1) / 2);
            assert.equal(signedCrossings(crossings, count).sum, 2 * numbers.reduce((a, b) => a + b, 0), entry.id);
            return numbers;
        });
        for (const other of others) assert.deepEqual(other, first, entry.id);
    }
});

test('un cruce es + si la hebra de abajo pasa de derecha a izquierda de la de arriba', () => {
    // Trébol visto de frente: los tres cruces tienen el mismo signo, y se comprueba con las tangentes
    const knot = buildKnot(catalogEntry('trefoil')), p = knot.positions;
    const {crossings, sum} = signedCrossings(findCrossings(knot, [0, 0, 1]), 1);
    assert.equal(crossings.length, 3);
    assert.equal(Math.abs(sum), 3);
    for (const {over, under, sign} of crossings) {
        const along = (at) => [0, 1].map((c) => p[3 * knot.next[Math.floor(at)] + c] - p[3 * Math.floor(at) + c]);
        const [ox, oy] = along(over), [ux, uy] = along(under);
        assert.equal(Math.sign(-oy * ux + ox * uy), sign);   // avance de la de abajo hacia la izquierda
    }
});

test('cada signo se dibuja junto a su cruce, y las flechas siguen la cuerda', () => {
    for (const entry of CATALOG) {
        const knot = buildKnot(entry), line = 0.3, radius = 0.6;
        for (let axis = 0; axis < 3; axis++) {
            const direction = [0, 0, 0];
            direction[axis] = 1;
            const {crossings, arcs} = buildDiagram(knot, direction, 1);
            const {discs, glyphs} = signStrokes(knot, crossings, axis, line, radius);
            assert.equal(discs.length, crossings.length * STROKE_FLOATS);
            const plus = crossings.filter((c) => c.sign > 0).length;
            assert.equal(glyphs.length, (crossings.length + plus) * STROKE_FLOATS);
            crossings.forEach(({over, sign}, k) => {
                const vertex = Math.floor(over),
                    at = [(axis + 1) % 3, (axis + 2) % 3].map((c) => knot.positions[3 * vertex + c]);
                const distance = Math.hypot(discs[6 * k] - at[0], discs[6 * k + 1] - at[1]);
                assert.ok(distance < 2 * (line + radius) + 1.5, `${entry.id}: ${distance}`);
                assert.equal(discs[6 * k + 5], sign > 0 ? SIGN_COLOR.PLUS : SIGN_COLOR.MINUS);
            });
            const arrows = arrowStrokes(knot, arcs, axis, line);
            assert.ok([...discs, ...glyphs, ...arrows].every(Number.isFinite), entry.id);
            assert.equal(arrows.length % (10 * STROKE_FLOATS), 0);
        }
    }
});

test('girar el nudo es rígido: no lo deforma, no lo despierta y no altera la relajación', () => {
    const turned = new KnotSession(), still = new KnotSession();
    const axis = [0.6, 0, 0.8], angle = 1.1;
    for (const s of [turned, still]) {
        s.load('figureEight');
        s.advance(200, Infinity, () => 0);
    }
    turned.rotate(axis, angle);
    assert.ok(Math.abs(turned.knot.length() - still.knot.length()) < 1e-9);
    for (const s of [turned, still]) s.advance(50, Infinity, () => 0);
    // Girar y relajar da lo mismo que relajar y girar: la inercia también giró
    still.rotate(axis, angle);
    turned.knot.positions.forEach((v, i) => assert.ok(Math.abs(v - still.knot.positions[i]) < 1e-6));
    assert.equal(turned.measure().intact, true);

    turned.load('trefoil');
    turned.advance(20000, Infinity);
    turned.rotate(axis, angle);
    assert.equal(turned.active, false);
});

test('etiqueta de pared y número de enlace como texto', () => {
    const wall = {
        axis: 'x',
        crossings: 8,
        uncolored: false,
        signSum: null,
        linked: false,
        modulus: null,
        broken: 0,
        gaveUp: false
    };
    assert.equal(STRINGS.wall(wall), 'x · 8 cruces');
    assert.equal(STRINGS.wall({...wall, crossings: 1, signSum: -1}), 'x · 1 cruce · suman −1');
    assert.equal(STRINGS.wall({...wall, signSum: 2, linked: true, uncolored: true}),
        'x · 8 cruces · entre cuerdas suman +2 · no se colorea');
    assert.equal(STRINGS.linking([]), '—');
    assert.equal(STRINGS.linking([0, -1, 1]), '0, −1, +1');
});

test('las flechas quedan dentro del ancho de la cuerda y apuntan en su sentido', () => {
    // Un anillo que gira en sentido antihorario, visto de frente
    const ring = Array.from({length: 80}, (_, i) => [Math.cos(i * Math.PI / 40), Math.sin(i * Math.PI / 40), 0]);
    const knot = Knot.fromCurves([ring], 80), radius = 80 / (2 * Math.PI), line = 0.3;
    const strokes = arrowStrokes(knot, [{component: 0, from: 0, to: 80}], 2, line);
    assert.ok(strokes.length > 0);
    for (let o = 0; o < strokes.length; o += STROKE_FLOATS) {
        const [x0, y0, x1, y1] = strokes.slice(o, o + 4);
        for (const [x, y] of [[x0, y0], [x1, y1]]) assert.ok(Math.abs(Math.hypot(x, y) - radius) < line);
        assert.ok(x0 * y1 - y0 * x1 > 0, 'antihorario');
    }
});
