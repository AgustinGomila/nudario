/** Quitar una cuerda de los enlaces tóricos, que son los de más cruces: siempre se puede, y se sabe qué queda. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {createDrawing, HAND_CROSSINGS} from '../src/core/knots/drawing.js';
import {findEntry} from '../src/core/knots/entries.js';
import {TORUS_KNOTS} from '../src/core/knots/torus-knots.js';

const LINKS = TORUS_KNOTS.filter(({components}) => components > 1);

/** Sin una de sus d cuerdas, T(p, q) es T(p − p/d, q − q/d); con una vuelta sola, un círculo o un nudo tórico. */
const rest = ({torus, components}) => torus.map((turns) => turns - turns / components);

test('de cualquier enlace tórico se puede quitar una cuerda, y queda otro tórico', () => {
    for (const entry of LINKS) {
        const session = new KnotSession(), [p, q] = rest(entry);
        session.load(entry.id);
        assert.ok(session.removeRope(0), entry.symbol);
        const {identity: [piece, ...others]} = session.entry;
        assert.equal(others.length, 0, entry.symbol);
        assert.equal(piece.components, entry.components - 1, entry.symbol);
        if (piece.components === 1) continue;
        const {symbol, same} = TORUS_KNOTS.find(({torus}) => torus[0] === p && torus[1] === q);
        assert.equal(piece.entries[0]?.symbol, same ?? symbol, `${entry.symbol} sin una cuerda`);
    }
});

test('en T(7, 7), cualquiera de las siete, recién cargado o acomodándose', () => {
    for (const steps of [0, 200]) {
        for (let rope = 0; rope < 7; rope++) {
            const session = new KnotSession();
            session.load('torus-7-7');
            session.advance(steps, Infinity);
            assert.ok(session.removeRope(rope), `la ${rope + 1}, a los ${steps} pasos`);
        }
    }
});

test('lo que queda se abre desde su dirección, pero a mano no se dibujan tantos cruces', () => {
    const session = new KnotSession();
    session.load('torus-7-7');
    assert.ok(session.removeRope(0));
    const {id, drawing} = session.entry, opened = findEntry(id);
    assert.ok(drawing.crossings.length > HAND_CROSSINGS);
    assert.equal(opened.drawing.crossings.length, drawing.crossings.length);
    assert.equal(createDrawing(drawing.curves), null);
});
