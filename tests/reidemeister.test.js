import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {CATALOG} from '../src/core/knots/catalog.js';
import {Knot} from '../src/core/knots/knot.js';
import {findCrossings} from '../src/core/topology/crossings.js';
import {ReidemeisterTracker} from '../src/core/topology/reidemeister.js';

const VIEW = [0, 0, 1];
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

/** Mueve un nudo por las curvas shape(0) … shape(1) y devuelve lo que se detecta. */
function follow(shape, frames) {
    const curves = (s) => shape(s)
        .map((point) => Array.from({length: 120}, (_, i) => point(2 * Math.PI * (i + 0.37) / 120)));
    const components = curves(0).map((curve, c) => ({start: 120 * c, count: curve.length}));
    const knot = new Knot(Float64Array.from(curves(0).flat(2)), components), tracker = new ReidemeisterTracker(VIEW);
    const moves = tracker.update(knot);
    for (let k = 1; k <= frames; k++) {
        knot.positions.set(curves(k / frames).flat(2));
        moves.push(...tracker.update(knot));
    }
    return moves.map(({type, change}) => [type, change]);
}

const circle = (radius, x, y, z) => (t) => [x + radius * Math.cos(t), y + radius * Math.sin(t), z];

test('movimiento 1: un rulo que aparece y se deshace', () => {
    const curl = (s) => [(t) => [10 * Math.cos(t), 10 * Math.sin(t) * (2 * s * Math.cos(t) + 1 - s), 3 * Math.sin(t)]];
    assert.deepEqual(follow(curl, 7), [[1, 1]]);
    assert.deepEqual(follow((s) => curl(1 - s), 7), [[1, -1]]);
});

test('movimiento 2: un anillo pasa por encima de otro', () => {
    const slideOver = (s) => [circle(10, 0, 0, 0), circle(10, 23 - 8 * s, 1, 5)];
    assert.deepEqual(follow(slideOver, 5), [[2, 2]]);
    assert.deepEqual(follow((s) => slideOver(1 - s), 5), [[2, -2]]);
});

test('movimiento 3: una hebra pasa sobre un cruce de otras dos', () => {
    // Dos anillos se cruzan en (0, ±√75); el tercero, más arriba, pasa por uno de esos cruces
    const pass = (s) => [circle(10, -5, 0, 0), circle(10, 5, 0, 3), circle(30, 1, 38.66 - 0.7 + 1.4 * s, 6)];
    assert.deepEqual(follow(pass, 5), [[3, 0]]);
});

test('en todo el catálogo, los movimientos explican cada cambio de los diagramas', () => {
    const total = {1: 0, 2: 0, 3: 0, null: 0};
    for (const {id} of CATALOG) {
        const session = new KnotSession(), trackers = AXES.map((axis) => new ReidemeisterTracker(axis));
        session.load(id);
        const count = (crossings) => [crossings.length, crossings.reduce((sum, {sign}) => sum + sign, 0)];
        let previous = AXES.map((axis) => count(findCrossings(session.knot, axis)));
        trackers.forEach((tracker) => tracker.update(session.knot));
        for (let frame = 0; frame < 120; frame++) {
            // Relajar, y a la vez girar: como en la app
            session.advance(6, Infinity, () => 0);
            session.rotate([0, 1, 0], 0.02);
            const now = AXES.map((axis) => count(findCrossings(session.knot, axis)));
            trackers.forEach((tracker, k) => {
                const moves = tracker.update(session.knot);
                for (const {type} of moves) total[type]++;
                assert.equal(moves.reduce((sum, m) => sum + m.change, 0), now[k][0] - previous[k][0], id);
                // Solo el movimiento 1 cambia la suma de los signos
                if (moves.some((m) => m.type === null)) return;
                assert.equal(moves.reduce((sum, m) => sum + m.change * m.sign, 0), now[k][1] - previous[k][1], id);
            });
            previous = now;
        }
    }
    const known = total[1] + total[2] + total[3];
    assert.ok(total[1] > 20 && total[2] > 20 && total[3] > 20, JSON.stringify(total));
    assert.ok(total.null < 0.01 * known, JSON.stringify(total));
});
