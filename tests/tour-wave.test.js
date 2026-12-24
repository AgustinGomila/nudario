/** El recorrido «¿Se puede desatar sacudiéndolo?»: el círculo enredado se abre, y el trébol no. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {averageCrossings} from '../src/core/geometry/average-crossings.js';
import {ElementId} from '../src/ui/page.js';
import {TourId, TOURS} from '../src/ui/tours.js';

/** Cruces promedio de una cuerda abierta que ondula; enredada tiene más de 10. */
const OPEN = 2;

const [shaken, opened, trefoil, tight] = TOURS[TourId.SHAKE].steps;
const load = (id) => {
    const session = new KnotSession();
    session.load(id);
    session.adjustRope({diameter: 0.72});
    return session;
};
/** Las opciones de un paso del recorrido. */
const arrange = (session, {numbers, repulsion}) => {
    session.repulsion = repulsion;
    session.adjustRope({
        waveAmplitude: numbers[ElementId.WAVE_AMPLITUDE], waveLength: numbers[ElementId.WAVE_LENGTH],
        wavePeriod: numbers[ElementId.WAVE_PERIOD], wavePulses: numbers[ElementId.WAVE_PULSES],
    });
};

test('con pulsos el círculo enredado se afloja antes que sin ellos', () => {
    const still = load(shaken.knot), waving = load(shaken.knot);
    arrange(waving, shaken);
    for (const session of [still, waving]) session.advance(4000, Infinity);
    assert.ok(averageCrossings(waving.knot) < 0.7 * averageCrossings(still.knot));
});

test('con la repulsión lejana se abre, se pase cuando se pase al segundo paso', () => {
    for (const before of [100, 1000, 3000]) {
        const session = load(shaken.knot);
        arrange(session, shaken);
        session.advance(before, Infinity);
        arrange(session, opened);
        session.advance(2500, Infinity);
        assert.ok(averageCrossings(session.knot) < OPEN, `tras ${before}: ${averageCrossings(session.knot)}`);
    }
});

test('al trébol no lo sueltan ni esos pulsos ni los más rápidos', () => {
    const session = load(trefoil.knot);
    for (const step of [trefoil, tight]) {
        arrange(session, step);
        for (let k = 0; k < 20; k++) {
            session.advance(300, Infinity);
            assert.ok(averageCrossings(session.knot) >= 3 && session.measure().intact);
        }
    }
});
