/** Lo que comparten las pruebas de nudos prácticos. */
import assert from 'node:assert/strict';
import {Trial} from '../src/core/rope/trial.js';

/** La carga con que se abre la página. */
export const LOAD = 20;

/** Las que ya se hicieron: siempre dan lo mismo, y cada una lleva segundos. */
const released = new Map();

/** Lo carga con las colas sostenidas, las suelta, y devuelve la prueba terminada: es para mirarla, no para seguirla. */
export function release(knot, friction, load = LOAD) {
    const key = [knot, friction, load].join();
    if (!released.has(key)) released.set(key, run(knot, friction, load));
    return released.get(key);
}

function run(knot, friction, load) {
    const trial = new Trial(knot, {friction, load});
    for (let k = 0; k < 150; k++) trial.advance(70);
    const before = trial.outcome;
    trial.held = false;
    for (let k = 0; k < 480; k++) trial.advance(70);
    assert.ok(trial.rope.positions.every(Number.isFinite) && trial.rope.deepest < 0.05, knot);
    return {trial, before, outcome: trial.outcome};
}
