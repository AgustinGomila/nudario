/** La velocidad no depende del monitor: a 30, 60, 144 o 240 Hz pasa lo mismo en el mismo tiempo. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Diagnostics} from '../src/app/diagnostics.js';
import {KnotSession} from '../src/app/knot-session.js';
import {findCrossings} from '../src/core/topology/crossings.js';
import {approach, FRAMES_PER_SECOND, Pacer} from '../src/core/pace.js';
import {replay} from '../tools/diagnose.mjs';

const RATES = Object.freeze([30, 60, 75, 144, 240]);

/**
 * Una sesión que avanza como en la app, en un monitor de tantos Hz.
 * @param {string} id
 * @param {number} rate
 */
function setUp(id, rate) {
    const session = new KnotSession(), diagnostics = new Diagnostics(session), pacer = new Pacer();
    session.load(id);
    const frames = FRAMES_PER_SECOND / rate;
    const run = (seconds, stop = () => false) => {
        let count = 0;
        for (; count < seconds * rate && !stop(); count++) {
            session.advance(pacer.due(6 * frames), Infinity, {frames});
            diagnostics.update(1000 * count / rate);
        }
        return count / rate;
    };
    return {session, diagnostics, run};
}

test('da los mismos pasos por segundo, sin perder ni inventar ninguno', () => {
    for (const rate of RATES) {
        for (const speed of [1, 6, 30]) {
            const pacer = new Pacer(), counts = [];
            for (let k = 0; k < 10 * rate; k++) counts.push(pacer.due(speed * FRAMES_PER_SECOND / rate));
            const total = counts.reduce((sum, v) => sum + v, 0);
            assert.ok(Math.abs(total - 600 * speed) <= 1, `${rate} Hz, ${speed}: ${total}`);
            assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, 'parejo');
        }
    }
    const pacer = new Pacer(), uneven = Array.from({length: 50}, (_, k) => pacer.due(6 + 0.05 * Math.sin(k)));
    assert.ok(uneven.every((v) => v === 6), 'un temblor del reloj no se nota');
    pacer.due(0.4);
    pacer.forget();
    assert.equal(pacer.due(0.4), 0);
});

test('acercarse de a partes de un cuadro es lo mismo que de una vez', () => {
    let left = 1;
    for (let k = 0; k < 4; k++) left *= 1 - approach(0.08, 0.25);
    assert.ok(Math.abs(1 - left - 0.08) < 1e-12);
});

test('relajar, cambiar un cruce y desatar tardan lo mismo en cualquier monitor', () => {
    const times = RATES.map((rate) => {
        const {session, run} = setUp('trefoil', rate);
        run(2);
        const {steps} = session;
        assert.ok(Math.abs(steps - 720) <= 6, `${rate} Hz: ${steps}`);
        const wall = [0, 0, 1], crossings = findCrossings(session.knot, wall);
        assert.ok(crossings.some((crossing) => session.changeCrossing(wall, crossing)));
        const change = run(5, () => !session.changing);
        assert.ok(Math.abs(change - 45 / FRAMES_PER_SECOND) <= 1.01 / rate, `${rate} Hz: ${change} s`);
        session.load('trefoil');
        session.setUntangling(true);
        const untangling = run(120, () => !session.active);
        session.setUntangling(false);
        return {rate, untangling};
    });
    const [, {untangling: expected}] = times;
    assert.ok(expected > 1 && expected < 120);
    for (const {rate, untangling} of times) {
        assert.ok(Math.abs(untangling / expected - 1) < 0.1, `${rate} Hz: ${untangling} s, no ${expected}`);
    }
});

test('después de un tirón vuelve al centro en el mismo tiempo, y el informe lo repite igual', () => {
    const places = RATES.map((rate) => {
        const {session, diagnostics, run} = setUp('figureEight', rate);
        run(0.5);
        const from = [...session.knot.positions.slice(0, 3)];
        session.grab(0, from.map((v) => v + 15));
        run(1);
        session.release();
        const before = Math.hypot(...session.knot.middle);
        run(0.2);
        const {fields, segments} = JSON.parse(JSON.stringify(diagnostics.report({})));
        const again = replay(fields, segments.filter(({rows}) => rows.length), () => {
        });
        const apart = Math.max(...again.knot.positions.map((v, a) => Math.abs(v - session.knot.positions[a])));
        assert.ok(apart < 1e-6, `${rate} Hz: ${apart}`);
        return Math.hypot(...session.knot.middle) / before;
    });
    assert.ok(places[1] > 0.1 && places[1] < 0.9, `está volviendo: ${places[1]}`);
    for (const place of places) assert.ok(Math.abs(place - places[1]) < 0.04, `${places}`);
});
