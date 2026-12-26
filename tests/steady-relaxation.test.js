/** La relajación en otro hilo: va a su velocidad, y da el mismo nudo que en este. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {SteadyRelaxation} from '../src/app/steady-relaxation.js';

/** Un nudo ya empezado, y la misma relajación con un reloj en que cada mirada tarda `lookMs`. */
function setUp(id, lookMs = 0) {
    const session = new KnotSession(), clock = {time: 0};
    session.load(id);
    session.adjustRope({diameter: 0.72});
    session.advance(20, Infinity);
    const start = structuredClone({state: session.save(), rope: session.setup.rope, stepsPerFrame: 6});
    return {session, clock, steady: new SteadyRelaxation(start, () => clock.time += lookMs)};
}

test('da los pasos que tocan por segundo, y la cuerda queda igual que en este hilo', () => {
    const {session, clock, steady} = setUp('figureEight');
    for (let k = 0; k < 250; k++) {
        clock.time += 4;
        assert.equal(steady.advance(), false, 'está al día');
    }
    assert.ok(Math.abs(steady.steps - 20 - 360) <= 1, `${steady.steps}`);
    session.advance(steady.steps - session.steps, Infinity);
    const {positions} = session.knot;
    const apart = positions.reduce((most, v, a) => Math.max(most, Math.abs(v - steady.positions[a])), 0);
    assert.ok(apart < 1e-3, `${apart}`);
});

test('si no llega, da los que puede de a turnos cortos, y no junta los atrasados', () => {
    const {clock, steady} = setUp('trefoil', 4);
    let turns = 0;
    clock.time += 16;
    while (clock.time < 2000) {
        const before = clock.time;
        steady.advance();
        turns++;
        assert.ok(clock.time - before < 25, 'deja lugar para los mensajes');
    }
    const {steps} = steady;
    assert.ok(turns > 50 && steps > 150 && steps < 720, `${steps} pasos en ${turns} turnos`);
    clock.time += 10_000;
    steady.advance();
    assert.ok(steady._left <= 18, 'después de una pausa no los recupera');
});
