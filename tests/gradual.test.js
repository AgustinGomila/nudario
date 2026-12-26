/** Las cuentas repartidas entre cuadros dan lo mismo que de una vez, aunque el nudo se mueva mientras tanto. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {advance, finish} from '../src/core/gradual.js';

/** Un reloj que avanza 1 en cada consulta. */
const ticking = () => {
    let clock = 0;
    return () => ++clock;
};

test('frena al pasarse del tiempo, pero siempre avanza, y al final da el valor', () => {
    const count = function* () {
        for (let k = 0; k < 5; k++) yield;
        return 'listo';
    };
    const work = count(), now = ticking();
    assert.equal(finish(count()), 'listo');
    assert.equal(advance(work, 3, now), null, 'tres pasos');
    assert.equal(advance(work, 0, now), null, 'ya tarde, uno más');
    assert.equal(advance(work, Infinity, now), 'listo');
});

test('las medidas del nudo no cambian por calcularse de a poco', () => {
    for (const id of ['threeTwist', 'borromean', 'torus-7-10']) {
        const session = new KnotSession();
        session.load(id);
        session.advance(20, Infinity);
        const expected = session.measure(), work = session.gradualMeasure();
        let measures = null, frames = 0;
        while (!measures) {
            measures = advance(work, 0);
            session.advance(1, Infinity);
            frames++;
        }
        assert.deepEqual(measures, expected, id);
        assert.ok(measures.intact && frames > 3, `${id}: ${frames}`);
    }
});
