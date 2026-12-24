/** Gravedad y piso: el nudo cae, no pasa del piso ni se rompe, se queda quieto, y cuelga de sus puntos fijos. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {Phase} from '../src/app/knot-modes.js';
import {Relaxer} from '../src/core/dynamics/relaxer.js';
import {buildKnot, CATALOG} from '../src/core/knots/catalog.js';
import {alexanderPolynomial} from '../src/core/topology/alexander.js';
import {DEFAULT_VIEW} from '../src/ui/view-options.js';
import {ProjectionRoom} from '../src/render/projection-room.js';

const DIAMETER = 2 * DEFAULT_VIEW.radius;
/** La mayor que se puede elegir en el panel. */
const STRONGEST = 0.02;
/** Redondeo, en lados. */
const TINY = 1e-9;

const heights = ({positions}) => positions.filter((_, a) => a % 3 === 1);
const lowest = (knot) => Math.min(...heights(knot));
const highest = (knot) => Math.max(...heights(knot));

/** Una sesión con gravedad, y la habitación que le pone el piso, como en la app. */
const fall = (id, gravity = DEFAULT_VIEW.gravityStrength) => {
    const session = new KnotSession(), room = new ProjectionRoom();
    session.load(id);
    session.adjustRope({diameter: DIAMETER, gravity});
    room.fit(session.knot.radius(), true);
    session.floor = -room.halfSize;
    const run = (frames) => {
        for (let k = 0; k < frames; k++) {
            session.advance(DEFAULT_VIEW.stepsPerFrame, Infinity);
            room.fitStanding(session.knot, session.grabbedVertex === null);
            session.floor = -room.halfSize;
        }
    };
    return {session, room, run};
};

test('aplastado con la mayor fuerza, ningún nudo se rompe ni pasa del piso', () => {
    for (const entry of CATALOG) {
        const knot = buildKnot(entry), relaxer = new Relaxer(knot);
        relaxer.diameter = DIAMETER;
        relaxer.floor = -knot.radius();
        relaxer.gravity = STRONGEST;
        const ground = relaxer.floor + DIAMETER / 2;
        for (let k = 0; k < 600; k++) {
            relaxer.step();
            assert.ok(lowest(knot) >= Math.min(ground, relaxer.floor) - TINY, entry.id);
        }
        assert.ok(Math.abs(lowest(knot) - ground) < TINY, `${entry.id}: está apoyado`);
        assert.deepEqual(alexanderPolynomial(knot), entry.alexander, entry.id);
    }
});

test('cae, se aplasta y se queda quieto, adentro de la habitación', () => {
    const {session, room, run} = fall('trefoil', STRONGEST), before = highest(session.knot) - lowest(session.knot);
    run(500);
    assert.equal(session.phase, Phase.SETTLED);
    assert.ok(session.measure().intact);
    assert.ok(highest(session.knot) - lowest(session.knot) < before / 4);
    assert.ok(Math.abs(lowest(session.knot) - session.floor - DIAMETER / 2) < 0.01, 'toca el piso');
    assert.ok(session.knot.positions.every((v) => Math.abs(v) < room.halfSize));
    // La habitación sigue al nudo, y no crece sola
    const {halfSize} = room;
    run(200);
    assert.ok(Math.abs(room.halfSize - halfSize) < 0.01);
    assert.equal(session.phase, Phase.SETTLED, 'mover el piso no lo despierta');
});

test('con un punto fijo queda colgado, y al soltarlo cae', () => {
    const {session, run} = fall('trefoil'), all = [...heights(session.knot)], top = all.indexOf(Math.max(...all));
    session.pinning = true;
    session.grab(top, [...session.knot.positions.subarray(3 * top, 3 * top + 3)]);
    session.drop();
    const height = heights(session.knot)[top] - session.floor;
    run(200);
    assert.ok(Math.abs(heights(session.knot)[top] - session.floor - height) < TINY, 'a la misma altura del piso');
    assert.ok(session.knot.middle[1] < heights(session.knot)[top], 'lo demás cuelga');
    session.pinning = false;
    run(200);
    assert.ok(highest(session.knot) - session.floor < height / 2, 'cae');
    assert.ok(session.measure().intact);
});

test('girarlo no lo mete en el piso', () => {
    const {session, run} = fall('figureEight');
    run(150);
    for (let k = 0; k < 20; k++) {
        session.rotate([1, 0, 0], 0.15);
        assert.ok(lowest(session.knot) >= session.floor - TINY);
        run(1);
    }
    assert.ok(session.measure().intact);
});

test('en pausa no cae; en 4D deja el piso; otro nudo empieza sin él', () => {
    const {session, run} = fall('trefoil');
    session.relaxing = false;
    const before = session.knot.middle[1] - session.floor;
    run(20);
    assert.ok(Math.abs(session.knot.middle[1] - session.floor - before) < TINY);
    session.relaxing = true;
    run(100);
    session.setFour(true);
    assert.equal(session.floor, null);
    assert.ok(session.restingKnot.middle.every((v) => Math.abs(v) < TINY));
    session.setFour(false);
    session.floor = -20;
    session.load('trefoil');
    assert.equal(session.floor, null);
});

test('al quitarle una cuerda en el piso, los anillos borromeos se separan igual', () => {
    const {session, run} = fall('borromean');
    run(200);
    assert.ok(session.removeRope(0));
    for (let k = 0; k < 60 && session.phase === Phase.LOOSENING; k++) {
        run(20);
        session.identifyAgain();
    }
    assert.ok(session.entry.identity.every(({certain, entries}) => certain && entries[0].crossings === 0));
    assert.equal(session.entry.identity.length, 2);
});
