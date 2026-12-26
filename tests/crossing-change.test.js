/** Cambiar un cruce: cambia ese y ningún otro, y se sabe qué nudo queda. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {Phase} from '../src/app/knot-modes.js';
import {buildKnot, CATALOG, catalogEntry} from '../src/core/knots/catalog.js';
import {findEntry} from '../src/core/knots/entries.js';
import {redraw} from '../src/core/knots/redraw.js';
import {axisVector} from '../src/core/geometry/vectors.js';
import {alexanderPolynomial} from '../src/core/topology/alexander.js';
import {changeCrossing} from '../src/core/topology/crossing-change.js';
import {findCrossings} from '../src/core/topology/crossings.js';
import {knotText} from '../src/ui/knot-text.js';
import {STRINGS} from '../src/ui/strings.js';

const AXIS_COUNT = 3;
const settled = (id, steps = 600) => {
    const session = new KnotSession();
    session.load(id);
    session.advance(steps, Infinity);
    return session;
};
/** La pared con menos cruces, y sus cruces. */
const bestWall = (knot) => Array.from({length: AXIS_COUNT}, (_, axis) => axisVector(axis))
    .map((direction) => ({direction, crossings: findCrossings(knot, direction)}))
    .sort((a, b) => a.crossings.length - b.crossings.length)[0];
const finish = (session) => {
    for (let k = 0; k < 200 && session.changing; k++) session.advance(1, Infinity);
};

test('se da vuelta solo ese cruce, y el dibujo de la pared queda igual', () => {
    for (const {id} of CATALOG) {
        const knot = settled(id).restingKnot, {direction, crossings} = bestWall(knot);
        let changed = 0;
        crossings.forEach((crossing, k) => {
            const positions = changeCrossing(knot, direction, crossing);
            if (!positions) return;
            changed++;
            const after = findCrossings({...knot, positions}, direction);
            assert.equal(after.length, crossings.length, id);
            after.forEach((is, i) => assert.equal(is.sign, (i === k ? -1 : 1) * crossings[i].sign, `${id} ${k} ${i}`));
        });
        assert.ok(changed >= crossings.length / 2, `${id}: ${changed} de ${crossings.length}`);
    }
});

test('del trébol visto con tres cruces queda el círculo; del 5₁ con cinco, el trébol', () => {
    for (const [id, count, symbol] of [['trefoil', 3, '0₁'], ['cinquefoil', 5, '3₁'], ['figureEight', 4, '0₁']]) {
        const knot = settled(id).restingKnot, {direction, crossings} = bestWall(knot);
        assert.equal(crossings.length, count, id);
        for (const crossing of crossings) {
            const positions = changeCrossing(knot, direction, crossing);
            if (!positions) continue;
            const changed = knot.clone();
            changed.positions.set(positions);
            assert.equal(redraw(changed).symbol, symbol, id);
        }
    }
});

test('volver a dibujar un nudo da el mismo', () => {
    for (const entry of CATALOG) {
        const drawn = redraw(buildKnot(entry));
        assert.deepEqual(alexanderPolynomial(buildKnot(drawn)), entry.alexander, entry.id);
        assert.equal(findEntry(drawn.id).id, drawn.id);
    }
});

test('la sesión pasa la hebra de a poco, y al terminar sigue con el nudo nuevo', () => {
    const session = settled('trefoil'), {direction, crossings} = bestWall(session.knot), original = session.entry;
    session.relaxing = false;
    const before = session.knot.positions.slice();
    assert.ok(crossings.some((crossing) => session.changeCrossing(direction, crossing)));
    assert.deepEqual([session.phase, session.graspable, session.startShape()], [Phase.CHANGING, false, null]);
    assert.ok(!session.changeCrossing(direction, crossings[0]), 'de a uno');
    session.advance(1, Infinity);
    const step = Math.max(...session.knot.positions.map((v, k) => Math.abs(v - before[k])));
    assert.ok(step < 0.1, `empieza suave: ${step}`);
    assert.equal(session.entry, original);
    finish(session);
    assert.equal(session.phase, Phase.PAUSED, 'sigue en pausa');
    assert.deepEqual([session.entry.symbol, session.entry.changes], ['0₁', {
        from: original,
        count: 1,
        joined: 0,
        removed: 0
    }]);
    assert.ok(session.measure().intact, 'los datos hablan del nudo nuevo');
    const {name, note} = knotText(session.entry);
    assert.equal(name, STRINGS.changed.circle);
    assert.ok(note.includes(STRINGS.knots.trefoil.name));
    session.load('trefoil');
    assert.equal(session.entry, catalogEntry('trefoil'));
});

test('relajado después del cambio, sigue siendo el que se dijo', () => {
    const session = settled('threeTwist'), {direction, crossings} = bestWall(session.knot);
    for (const crossing of crossings) {
        if (!session.changeCrossing(direction, crossing)) continue;
        finish(session);
        session.relaxing = true;
        for (let k = 0; k < 4; k++) {
            session.advance(300, Infinity);
            session.identifyAgain();
            assert.ok(session.measure().intact);
        }
        assert.equal(session.entry.changes.count, 1);
        return;
    }
    assert.fail('ningún cruce se pudo cambiar');
});

test('entrar en 4D en medio de un cambio lo termina', () => {
    const session = settled('trefoil'), {direction, crossings} = bestWall(session.knot);
    assert.ok(crossings.some((crossing) => session.changeCrossing(direction, crossing)));
    session.setFour(true);
    assert.deepEqual([session.changing, session.entry.symbol, session.phase], [false, '0₁', Phase.FOUR]);
});
