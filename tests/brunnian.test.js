/** Enlaces brunnianos: ningún par enganchado, no se separan, y al quitar una cuerda cualquiera se sueltan todas. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {Phase} from '../src/app/knot-modes.js';
import {buildKnot, catalogEntry} from '../src/core/knots/catalog.js';
import {brunnianChain} from '../src/core/knots/generators.js';
import {linkingNumbers, simplestView} from '../src/core/topology/crossings.js';
import {alexanderPolynomial} from '../src/core/topology/alexander.js';
import {jonesPolynomial} from '../src/core/topology/jones.js';
import {knotText} from '../src/ui/knot-text.js';
import {STRINGS} from '../src/ui/strings.js';

const BRUNNIAN = ['borromean', 'brunnianChain'];
/** Pasos entre una medida y la siguiente, y tope para que se separen. */
const CHUNK = 200, MOST_STEPS = 4000;

const settled = (id, steps = 600) => {
    const session = new KnotSession();
    session.load(id);
    session.advance(steps, Infinity);
    return session;
};
const jonesOf = (knot) => jonesPolynomial(knot, simplestView(knot).crossings);
/** Jones de unas cuerdas sueltas, salvo el corrimiento: los números combinatorios, con signo. */
const LOOSE = {2: [1, 1], 3: [1, 2, 1], 4: [1, 3, 3, 1]};

test('no se separan, aunque ningún par está enganchado', () => {
    for (const id of BRUNNIAN) {
        const knot = buildKnot(catalogEntry(id)), {length} = knot.components;
        assert.ok(linkingNumbers(simplestView(knot).crossings, length).every((n) => n === 0), id);
        assert.notDeepEqual(jonesOf(knot).coefficients.map(Math.abs), LOOSE[length], id);
    }
});

test('con tres cuerdas, la cadena son los anillos borromeos', () => {
    const chain = buildKnot({vertices: 180, curves: () => brunnianChain(3)}), rings = catalogEntry('borromean');
    assert.deepEqual(alexanderPolynomial(chain), rings.alexander);
    assert.deepEqual(jonesOf(chain), jonesOf(buildKnot(rings)));
});

for (const id of BRUNNIAN) {
    const {length} = buildKnot(catalogEntry(id)).components;
    for (let rope = 0; rope < length; rope++) {
        test(`${id}: sin la cuerda ${rope + 1}, las demás se separan solas`, () => {
            const session = settled(id), {entry} = session;
            assert.ok(session.removeRope(rope));
            assert.deepEqual(session.entry.changes, {from: entry, count: 0, joined: 0, removed: 1});
            assert.deepEqual(session.ropes, Array.from({length}, (_, c) => c).filter((c) => c !== rope));
            assert.equal(session.phase, Phase.LOOSENING);
            while (session.phase === Phase.LOOSENING && session.steps < MOST_STEPS) {
                session.advance(CHUNK, Infinity);
                session.identifyAgain();
            }
            assert.ok(session.steps < MOST_STEPS, 'llega antes del tope');
            assert.ok(session.measure().intact, 'separarse no las cambia');
            assert.ok(session.entry.identity.every(({certain, entries}) => certain && entries[0].crossings === 0));
            assert.equal(session.entry.identity.length, length - 1);
            assert.equal(knotText(session.entry).name, STRINGS.changed.loose);
        });
    }
}

test('quitar de a una hasta que queda un círculo, y volver a empezar', () => {
    const session = settled('hopf');
    session.relaxing = false;
    assert.ok(session.removeRope(0));
    assert.deepEqual([session.entry.symbol, session.ropes, session.phase], ['0₁', [1], Phase.RELAXING]);
    assert.ok(!session.removeRope(0), 'la última no se quita');
    session.load('hopf');
    assert.deepEqual([session.entry.changes, session.ropes], [undefined, [0, 1]]);
});

test('en 4D no se quitan, y a un enlace que sigue enlazado no se lo separa', () => {
    const session = settled('borromean');
    session.setFour(true);
    assert.ok(!session.removeRope(0));
    // Cuatro anillos en cadena: sin el último, los otros siguen enganchados
    const chained = settled('braid-4-aabbcc');
    assert.equal(chained.knot.components.length, 4);
    const lengths = chained.ropes.map((rope) => {
        const one = settled('braid-4-aabbcc');
        assert.ok(one.removeRope(rope));
        return one.phase;
    });
    assert.ok(lengths.includes(Phase.RELAXING));
});
