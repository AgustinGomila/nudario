/** Mover el nudo con el teclado: lo mismo que con el puntero, sin navegador. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KeyboardControls, KeyMode} from '../src/app/keyboard-controls.js';
import {KnotSession} from '../src/app/knot-session.js';
import {OrbitCamera} from '../src/render/orbit-camera.js';
import {STRINGS} from '../src/ui/strings.js';

/** Un lienzo enfocado con Tab, y cómo apretarle teclas. */
function open(id) {
    const canvas = Object.assign(new EventTarget(), {matches: () => true});
    const session = new KnotSession(), camera = new OrbitCamera();
    session.load(id);
    const controls = new KeyboardControls(canvas, camera, session);
    const press = (key, options = {}) => {
        const event = Object.assign(new Event('keydown', {cancelable: true}), {key, ...options});
        canvas.dispatchEvent(event);
        return event.defaultPrevented;
    };
    canvas.dispatchEvent(new Event('focus'));
    return {canvas, session, camera, controls, press};
}

test('Enter toma la cuerda, las flechas tiran de ella y Enter la suelta', () => {
    const {session, camera, controls, press} = open('trefoil'), {vertex} = controls;
    const seen = () => camera.project([...session.knot.positions.subarray(3 * vertex, 3 * vertex + 3)]);
    assert.equal(controls.mode, KeyMode.CHOOSE);
    const {x} = seen(), {yaw} = camera;
    press('Enter');
    assert.deepEqual([session.grabbedVertex, controls.mode], [vertex, KeyMode.PULL]);
    for (let k = 0; k < 100; k++) {
        press('ArrowRight');
        session.advance(5, Infinity, () => 0);
    }
    assert.ok(seen().x > x + 0.2 && seen().x < 1, 'va hacia la derecha, sin salirse');
    assert.equal(camera.yaw, yaw, 'la vista no gira mientras tanto');
    press('Enter');
    assert.equal(session.grabbedVertex, null);
    assert.ok(session.measure().intact);
});

test('la cuerda se suelta con Escape, al irse, al usar el mouse y al cambiar de nudo', () => {
    const {canvas, session, controls, press} = open('trefoil');
    for (const leave of [
        () => press('Escape'), () => canvas.dispatchEvent(new Event('blur')),
        () => canvas.dispatchEvent(new Event('pointerdown')),
    ]) {
        press('Enter');
        assert.notEqual(session.grabbedVertex, null);
        leave();
        assert.equal(session.grabbedVertex, null);
    }
    assert.equal(controls.mode, null);
    press('Enter');
    session.load('hopf');
    controls.forget();
    assert.equal(controls.mode, KeyMode.CHOOSE);
    press('ArrowRight');
    assert.equal(session.grabbedVertex, null);
});

test('las flechas giran la vista; con Alt, el nudo; con Mayúsculas, recorren las cuerdas', () => {
    const {session, camera, controls, press} = open('hopf'), {yaw} = camera, before = session.knot.positions.slice();
    press('ArrowRight', {altKey: true});
    assert.equal(camera.yaw, yaw);
    assert.notDeepEqual(session.knot.positions, before);
    press('ArrowRight');
    assert.notEqual(camera.yaw, yaw);

    const {components, componentOf} = session.knot, {vertex} = controls;
    const visited = new Set();
    for (let k = 0; k < 200; k++) {
        press('ArrowLeft', {shiftKey: true});
        visited.add(componentOf[controls.vertex]);
    }
    assert.deepEqual([...visited], [componentOf[vertex]], 'no se sale de la cuerda');
    press('ArrowUp', {shiftKey: true});
    assert.equal(componentOf[controls.vertex], (componentOf[vertex] + 1) % components.length);
    const {distance} = camera;
    press('+');
    assert.ok(camera.distance < distance);
});

test('en 4D no se tira, y las teclas de otros quedan libres', () => {
    const {session, controls, press} = open('trefoil');
    session.setFour(true);
    controls.forget();
    assert.deepEqual([controls.mode, controls.vertex], [KeyMode.FOUR, null]);
    press('Enter');
    press('ArrowRight', {shiftKey: true});
    assert.equal(session.grabbedVertex, null);
    for (const [key, options] of [[' '], ['r'], ['Tab'], ['Escape'], ['ArrowLeft', {ctrlKey: true}]]) {
        assert.equal(press(key, options), false, key);
    }
    for (const mode of Object.values(KeyMode)) assert.ok(STRINGS.keys[mode], mode);
});
