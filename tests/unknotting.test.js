/** El desafío de desanudar: los mínimos que promete se alcanzan jugando, y cada estado se reconoce. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {LEVELS, originOf, Progress, progressOf} from '../src/core/games/unknotting.js';
import {findEntry} from '../src/core/knots/entries.js';
import {redraw} from '../src/core/knots/redraw.js';
import {axisVector} from '../src/core/geometry/vectors.js';
import {changeCrossing} from '../src/core/topology/crossing-change.js';
import {findCrossings} from '../src/core/topology/crossings.js';

const AXIS_COUNT = 3, SETTLE_STEPS = 800;
/** Tóricos: por dónde se baja hasta el círculo, de a un cambio. */
const ROUTES = {cinquefoil: ['3₁', '0₁'], 'knot-7-1': ['5₁', '3₁', '0₁'], torus34: ['5₁', '3₁', '0₁']};
/** Sus vueltas a lo largo y a lo ancho del toro. */
const WINDINGS = {cinquefoil: [2, 5], 'knot-7-1': [2, 7], torus34: [3, 4]};
const CIRCLE = '0₁';

/** Cambia, en alguna pared, un cruce que lleve al nudo pedido. */
function changeTo(session, symbol) {
    for (let axis = 0; axis < AXIS_COUNT; axis++) {
        const direction = axisVector(axis), knot = session.knot;
        for (const crossing of findCrossings(knot, direction)) {
            const positions = changeCrossing(knot, direction, crossing);
            if (!positions) continue;
            const changed = knot.clone();
            changed.positions.set(positions);
            if (redraw(changed)?.symbol !== symbol || !session.changeCrossing(direction, crossing)) continue;
            while (session.changing) session.advance(1, Infinity);
            session.advance(SETTLE_STEPS, Infinity);
            return true;
        }
    }
    return false;
}

for (const level of LEVELS) {
    test(`${level.id} se desanuda con ${level.minimum}`, () => {
        const session = new KnotSession(), route = ROUTES[level.id] ?? [CIRCLE];
        assert.equal(route.length, level.minimum);
        session.load(level.id);
        assert.equal(progressOf(level, session.entry), Progress.START);
        session.advance(SETTLE_STEPS, Infinity);
        route.forEach((symbol, k) => {
            assert.ok(changeTo(session, symbol), `no se llega a ${symbol}`);
            assert.deepEqual(originOf(session.entry), {id: level.id, count: k + 1});
            assert.equal(progressOf(level, session.entry), symbol === CIRCLE ? Progress.MINIMUM : Progress.KNOTTED);
        });
    });
}

test('con menos no se puede: ninguno es el círculo, y los de más de uno son tóricos', () => {
    assert.equal(new Set(LEVELS.map(({id}) => id)).size, LEVELS.length);
    for (const {id, minimum} of LEVELS) {
        assert.notEqual(findEntry(id).symbol, CIRCLE);
        const [p, q] = WINDINGS[id] ?? [2, 3];
        assert.equal(minimum, (p - 1) * (q - 1) / 2, id);
    }
});

test('llegar con cambios de más también se reconoce', () => {
    const circle = findEntry('tangledCircle'), [level] = LEVELS;
    const entry = (count, certain = true) => ({
        id: 'dibujo', changes: {from: findEntry(level.id), count},
        identity: [{certain, components: 1, entries: [{...circle, crossings: 0}], others: [], unlinked: false}],
    });
    assert.equal(progressOf(level, entry(1)), Progress.MINIMUM);
    assert.equal(progressOf(level, entry(2)), Progress.MORE);
    assert.equal(progressOf(level, entry(1, false)), Progress.KNOTTED);
});
