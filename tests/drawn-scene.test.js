import assert from 'node:assert/strict';
import test from 'node:test';
import {DrawnScene} from '../src/app/drawn-scene.js';
import {KnotSurface} from '../src/app/knot-surface.js';
import {buildKnot, catalogEntry} from '../src/core/knots/catalog.js';

const state = (changes = {}) => ({style: {colors: [[0, 0.5, 1]], ribbon: null, pins: []}, size: 3, ...changes});

test('la misma escena se dibuja una sola vez, y cualquier diferencia la dibuja de nuevo', () => {
    const scene = new DrawnScene(), knot = buildKnot(catalogEntry('trefoil'));
    assert.ok(scene.changes(knot, state()), 'la primera');
    assert.ok(!scene.changes(knot, state()), 'igual, aunque los objetos sean otros');
    const different = [
        state({size: 4}), state({more: undefined}), state({style: {...state().style, colors: [[0, 0.5, 0.9]]}}),
        state({style: {...state().style, ribbon: {width: 1}}}), state({style: {...state().style, pins: [3]}}),
    ];
    for (const other of different) {
        assert.ok(scene.changes(knot, other), JSON.stringify(other));
        assert.ok(!scene.changes(knot, structuredClone(other)));
    }
    knot.positions[7] += 1e-9;
    assert.ok(scene.changes(knot, different.at(-1)), 'se movió un vértice');
    assert.ok(!scene.changes(knot, different.at(-1)));
    assert.ok(scene.changes(knot.clone(), different.at(-1)), 'otro nudo, con la misma forma');
    scene.forget();
    assert.ok(scene.changes(knot, different.at(-1)), 'se pidió de nuevo');
});

test('la superficie avisa cuando cambia su malla, y se queda quieta con la cuerda', () => {
    const surface = new KnotSurface(), knot = buildKnot(catalogEntry('trefoil'));
    const frame = Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1), update = () => {
        surface.update(knot, frame, 0, () => 1);
        return surface.changes;
    };
    let last = update();
    assert.ok(last > 0);
    assert.equal(update(), last);
    knot.positions[0] += 0.1;
    assert.ok(update() > last, 'acompaña a la cuerda');
    for (let k = 0; k < 2000; k++) update();
    last = surface.changes;
    assert.equal(update(), last, 'y termina de acomodarse');
});
