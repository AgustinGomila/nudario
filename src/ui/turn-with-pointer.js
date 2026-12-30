/** turn-with-pointer.js — Girar y acercar el dibujo de una página: con el puntero, la rueda y las flechas. */

import {DEGREE} from '../core/geometry/rotation.js';
import {arrowOf} from './keys.js';

/** Radianes por píxel, y zoom por unidad de rueda: como en la app. */
const ROTATE_SPEED = 0.008, WHEEL_SPEED = 0.0012;
/** Radianes por cada flecha. */
const KEY_TURN = 5 * DEGREE;

/**
 * Arrastrar gira, la rueda o dos dedos acercan, y las flechas también giran.
 * @param {HTMLCanvasElement} canvas
 * @param {import('../render/orbit-camera.js').OrbitCamera} camera
 */
export function turnWithPointer(canvas, camera) {
    /** Los dedos apoyados, o el ratón. */
    const pointers = new Map();
    const spread = () => {
        const [a, b] = [...pointers.values()];
        return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
    };
    canvas.addEventListener('pointerdown', (e) => {
        canvas.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
    });
    canvas.addEventListener('pointermove', (e) => {
        const last = pointers.get(e.pointerId);
        if (!last) return;
        const before = pointers.size > 1 ? spread() : 0;
        pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
        if (before) camera.zoom(before / spread());
        else camera.rotate(-(e.clientX - last.x) * ROTATE_SPEED, (e.clientY - last.y) * ROTATE_SPEED);
    });
    for (const type of ['pointerup', 'pointercancel']) {
        canvas.addEventListener(type, (e) => pointers.delete(e.pointerId));
    }
    canvas.addEventListener('wheel', (e) => {
        // Sin Ctrl desplaza la página, que sigue debajo del dibujo; pellizcar en un panel táctil llega con Ctrl
        if (!e.ctrlKey) return;
        e.preventDefault();
        camera.zoom(Math.exp(e.deltaY * WHEEL_SPEED));
    }, {passive: false});
    canvas.addEventListener('keydown', (e) => {
        const arrow = arrowOf(e.key);
        if (!arrow) return;
        e.preventDefault();
        camera.rotate(arrow[0] * KEY_TURN, arrow[1] * KEY_TURN);
    });
}
