/** Abrir un cruce: el dibujo queda sin ese y con los demás, y se sabe qué enlace es. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {Phase} from '../src/app/knot-modes.js';
import {LEVELS, Progress, progressOf} from '../src/core/games/unknotting.js';
import {axisVector} from '../src/core/geometry/vectors.js';
import {CATALOG} from '../src/core/knots/catalog.js';
import {redraw} from '../src/core/knots/redraw.js';
import {changeCrossing} from '../src/core/topology/crossing-change.js';
import {joinCrossing, joinedKnot, Turn} from '../src/core/topology/crossing-join.js';
import {findCrossings} from '../src/core/topology/crossings.js';
import {jonesPolynomial} from '../src/core/topology/jones.js';
import {knotText} from '../src/ui/knot-text.js';

const AXIS_COUNT = 3, TURNS = Object.values(Turn);
/** Entre todos los del catálogo, la parte de los cruces que se puede abrir: con el nudo recién acomodado. */
const ENOUGH = 0.9;
const settled = (id, steps = 600) => {
    const session = new KnotSession();
    session.load(id);
    session.advance(steps, Infinity);
    return session;
};
const walls = (knot) => Array.from({length: AXIS_COUNT}, (_, axis) => axisVector(axis))
    .map((direction) => ({direction, crossings: findCrossings(knot, direction)}))
    .sort((a, b) => a.crossings.length - b.crossings.length);
const finish = (session) => {
    for (let k = 0; k < 200 && session.changing; k++) session.advance(1, Infinity);
};
/** El primer cruce que se deje abrir así. */
const joinFirst = (session, turn) => walls(session.knot).some(({direction, crossings}) => (
    crossings.some((crossing) => session.joinCrossing(direction, crossing, turn))));
/** Doblar para el lado al que va la de abajo respeta el sentido de las dos. */
const keepsDirections = ({sign}, turn) => (sign > 0) === (turn === Turn.LEFT);
const joined = (join) => joinedKnot(join.positions, join.ropes).knot;

/**
 * Suma de polinomios de Jones, por exponente en mitades.
 * @param {[number, import('../src/core/topology/jones.js').Jones, number][]} terms — factor, polinomio y corrimiento
 */
function combine(terms) {
    const sum = new Map();
    for (const [factor, {lowest, coefficients}, shift] of terms) {
        coefficients.forEach((c, k) => {
            const power = lowest + 2 * k + shift;
            sum.set(power, (sum.get(power) ?? 0) + factor * c);
        });
    }
    return [...sum].filter(([, c]) => c !== 0).sort(([a], [b]) => a - b);
}

test('se va solo ese cruce, y se parte una cuerda, se juntan dos o queda la misma', () => {
    let total = 0, done = 0;
    for (const {id} of CATALOG) {
        const knot = settled(id).restingKnot, ropes = knot.components.length;
        for (const {direction, crossings} of walls(knot)) {
            for (const crossing of crossings) {
                for (const turn of TURNS) {
                    total++;
                    const join = joinCrossing(knot, direction, crossing, turn);
                    if (!join) continue;
                    done++;
                    const after = joined(join), own = crossing.overComponent === crossing.underComponent;
                    assert.equal(findCrossings(after, direction).length, crossings.length - 1, id);
                    assert.equal(after.components.length,
                        !own ? ropes - 1 : keepsDirections(crossing, turn) ? ropes + 1 : ropes, id);
                    assert.ok(after.components.every(({count}) => count >= 12), id);
                }
            }
        }
    }
    assert.ok(done >= ENOUGH * total, `${done} de ${total}`);
});

test('cumple la relación de Jones: t⁻¹ V₊ − t V₋ = (t^½ − t^−½) V₀', () => {
    let checked = 0;
    for (const {id} of CATALOG) {
        const knot = settled(id).restingKnot, [{direction, crossings}] = walls(knot);
        const jones = (positions, of = knot) => {
            const shown = positions ? {...of, positions} : of;
            return jonesPolynomial(shown, findCrossings(shown, direction));
        };
        for (const crossing of crossings) {
            const flipped = changeCrossing(knot, direction, crossing);
            const join = joinCrossing(knot, direction, crossing, crossing.sign > 0 ? Turn.LEFT : Turn.RIGHT);
            if (!flipped || !join) continue;
            // Si una cuerda se parte o se juntan dos, el recorrido sigue siendo el de antes: los signos no cambian
            const [plus, minus] = crossing.sign > 0 ? [jones(), jones(flipped)] : [jones(flipped), jones()];
            const zero = jones(null, joined(join));
            assert.deepEqual(combine([[1, plus, -2], [-1, minus, 2]]), combine([[1, zero, 1], [-1, zero, -1]]), id);
            checked++;
        }
    }
    assert.ok(checked > 40, `${checked}`);
});

test('del trébol visto con tres cruces quedan el enlace de Hopf o el círculo', () => {
    const knot = settled('trefoil').restingKnot, [{direction, crossings}] = walls(knot), found = new Set();
    assert.equal(crossings.length, 3);
    for (const crossing of crossings) {
        for (const turn of TURNS) {
            const join = joinCrossing(knot, direction, crossing, turn);
            if (!join) continue;
            const symbol = keepsDirections(crossing, turn) ? '2²₁' : '0₁';
            const {identity: [{entries}]} = redraw(joined(join));
            assert.equal(entries[0].symbol, symbol);
            found.add(symbol);
        }
    }
    assert.equal(found.size, 2);
});

test('la sesión acerca las hebras, y al terminar sigue con el enlace nuevo', () => {
    const session = settled('hopf'), original = session.entry;
    session.relaxing = false;
    assert.ok(joinFirst(session, Turn.LEFT));
    assert.deepEqual([session.phase, session.entry, session.ropes], [Phase.CHANGING, original, [0, 1]]);
    assert.equal(session.knot.components.length, 2, 'todavía son dos');
    finish(session);
    assert.deepEqual([session.phase, session.ropes], [Phase.PAUSED, [0]]);
    assert.deepEqual(session.entry.changes, {from: original, count: 0, joined: 1, removed: 0});
    assert.match(knotText(session.entry).note, /con las hebras unidas en 1 cruce/);

    // Y de vuelta: al partirse, la parte nueva toma un color libre
    session.relaxing = true;
    session.advance(300, Infinity);
    assert.ok(session.measure().intact);
    for (const turn of TURNS) {
        if (session.ropes.length === 1 && joinFirst(session, turn)) finish(session);
    }
    if (session.ropes.length > 1) assert.deepEqual(session.ropes, [0, 1]);
});

test('después de abrirlo se acomoda sin romperse, con sus lados parejos', () => {
    for (const {id} of CATALOG) {
        for (const turn of TURNS) {
            const session = settled(id, 300);
            if (!joinFirst(session, turn)) continue;
            finish(session);
            session.advance(500, Infinity);
            session.identifyAgain();
            assert.ok(session.measure().intact, `${id} ${turn}`);
            const {positions: p, next, vertexCount} = session.restingKnot;
            const longest = Math.max(...Array.from({length: vertexCount}, (_, i) => Math.hypot(
                ...[0, 1, 2].map((c) => p[3 * next[i] + c] - p[3 * i + c]))));
            assert.ok(longest < 1.3, `${id} ${turn}: ${longest}`);
        }
    }
});

test('los puntos fijos siguen en su lugar', () => {
    const session = settled('trefoil');
    session.pinning = true;
    for (const vertex of [10, 70]) {
        session.grab(vertex, [...session.knot.positions.subarray(3 * vertex, 3 * vertex + 3)]);
        session.drop();
    }
    const pinned = [...session.pins];
    assert.deepEqual(pinned, [10, 70]);
    assert.ok(TURNS.some((turn) => joinFirst(session, turn)));
    const {_change: change} = session, last = change.changed;
    finish(session);
    assert.equal(session.pins.size, 2);
    const at = (knot, i) => [...knot.positions.subarray(3 * i, 3 * i + 3)];
    // Si se agregaron vértices, corren a los que les siguen
    const extra = last.vertexCount - 120;
    for (const [k, pin] of [...session.pins].entries()) {
        assert.ok([0, 2, extra].some((shift) => (
            at(last, pinned[k] + shift).every((v, c) => Math.abs(v - at(session.knot, pin)[c]) < 1e-9))));
    }
});

test('en el desafío, unir hebras no cuenta como desanudar', () => {
    const [level] = LEVELS, session = settled(level.id);
    assert.ok(TURNS.some((turn) => joinFirst(session, turn)));
    finish(session);
    assert.equal(progressOf(level, session.entry), Progress.JOINED);
});
