/** La resolución: baja solo si con eso se gana fluidez, y la imagen quieta siempre es nítida. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Sharpness} from '../src/app/sharpness.js';

const REFRESH_MS = 1000 / 60;

/**
 * Corre en un equipo inventado: lo que trabaja el procesador, y lo que tarda la placa, fijo y con todos los píxeles.
 * @returns {{fps: number, resolutions: number[]}} al final, y las que se usaron, en orden
 */
function run({busy, fixed = 5, pixels = 0, seconds = 12, sharpness = new Sharpness(), isDrawn = true}) {
    const resolutions = [];
    let time = 0, frames = 0;
    while (time < 1000 * seconds) {
        const {resolution} = sharpness;
        if (resolutions.at(-1) !== resolution) resolutions.push(resolution);
        const interval = Math.max(REFRESH_MS, busy + 1, fixed + pixels * resolution ** 2);
        sharpness.add({interval, busy, isDrawn});
        time += interval;
        if (time > 1000 * seconds / 2) frames++;
    }
    return {fps: frames / (seconds / 2), resolutions};
}

test('si la placa no llega, usa los píxeles que alcanzan', () => {
    assert.deepEqual(run({busy: 9, pixels: 18}).resolutions, [1, 0.65, 0.8]);
    const {fps, resolutions} = run({busy: 9, pixels: 26});
    assert.deepEqual(resolutions, [1, 0.65, 0.8, 0.65], 'con 0,8 no era suficiente');
    assert.ok(fps > 59);
    const sharpness = new Sharpness();
    run({busy: 9, pixels: 26, sharpness});
    assert.deepEqual(sharpness.trials.slice(0, 5).map(({resolution}) => resolution), [1, 1, 0.65, 0.8, 0.65]);
    assert.ok(sharpness.trials[1].interval > 30 && sharpness.trials[2].interval < 17, 'queda por qué la eligió');
    assert.ok(sharpness.trials.length <= 12);
});

test('si llega, o lo que demora es otra cosa, quedan todos', () => {
    assert.deepEqual(run({busy: 9}).resolutions, [1]);
    assert.deepEqual(run({busy: 40, pixels: 25}).resolutions, [1], 'el procesador');
    // Un navegador que ahorra energía va a 30, haga lo que haga: prueba pocas veces, y cada vez menos
    const {resolutions} = run({busy: 5, fixed: 33, seconds: 100});
    assert.deepEqual(resolutions, [1, 0.65, 1, 0.65, 1, 0.65, 1]);
});

test('al quedar quieta se ve nítida, y sigue así hasta que se mueve de verdad', () => {
    const sharpness = new Sharpness(), frame = {interval: 20, busy: 9};
    run({busy: 9, pixels: 26, sharpness});
    assert.equal(sharpness.resolution, 0.65);
    const add = (count, isDrawn) => {
        for (let k = 0; k < count; k++) sharpness.add({...frame, isDrawn});
    };
    add(5, false);
    assert.equal(sharpness.resolution, 0.65, 'un cuadro sin cambios no alcanza');
    add(8, false);
    assert.equal(sharpness.resolution, 1);
    // El dibujo que la afina no es un movimiento, ni uno suelto, como al pasar el puntero
    add(1, true);
    for (let k = 0; k < 20; k++) {
        add(2, true);
        add(13, false);
        assert.equal(sharpness.resolution, 1);
    }
    add(12, true);
    assert.equal(sharpness.resolution, 0.65, 'ya sabe cuál conviene');
    sharpness.reset();
    assert.equal(sharpness.resolution, 1);
});
