/** Lo que comparten las pruebas de nudos prácticos. */
import assert from 'node:assert/strict';
import {Trial} from '../src/core/rope/trial.js';

/** La carga con que se abre la página. */
export const LOAD = 20;

/** Lo carga con las colas sostenidas, las suelta, y devuelve la prueba terminada. */
export function release(knot, friction, load = LOAD) {
    const trial = new Trial(knot, {friction, load});
    for (let k = 0; k < 150; k++) trial.advance(70);
    const before = trial.outcome;
    trial.held = false;
    for (let k = 0; k < 480; k++) trial.advance(70);
    assert.ok(trial.rope.positions.every(Number.isFinite) && trial.rope.deepest < 0.05, knot);
    return {trial, before, outcome: trial.outcome};
}
