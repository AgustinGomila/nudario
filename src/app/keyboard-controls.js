/**
 * KeyboardControls — Lo mismo que PointerControls, con el teclado y el dibujo enfocado.
 *
 * Las flechas giran la vista y, con Alt, el nudo. Con Mayúsculas recorren la cuerda, para elegir de dónde tirar. Enter
 * la toma de ahí: mientras tanto las flechas la llevan por la pantalla, y Enter o Escape la sueltan.
 */

import {arrowOf} from '../ui/keys.js';

/** Radianes por pulsación. */
const TURN_STEP = 0.08;
/** Distancia de la cámara, por pulsación. */
const ZOOM_STEP = 1.1;
/** Pulsaciones para recorrer una cuerda entera. */
const ROPE_STEPS = 60;
/** Lo que se lleva la cuerda por pulsación, en medias alturas de la pantalla, y hasta dónde: 1 es el borde. */
const PULL_STEP = 0.06, PULL_LIMIT = 0.95;

/**
 * Qué hacen las flechas. FOUR: solo giran, porque de una proyección no se puede tirar. RIDE: miran alrededor.
 * @enum {string}
 */
export const KeyMode = Object.freeze({CHOOSE: 'choose', PULL: 'pull', FOUR: 'four', RIDE: 'ride'});

export class KeyboardControls {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {import('../render/orbit-camera.js').OrbitCamera|import('../render/ride-camera.js').RideCamera} camera
     * @param {import('./knot-session.js').KnotSession} session
     */
    constructor(canvas, camera, session) {
        /** Durante el viaje con la canica es otra. */
        this.camera = camera;
        this._session = session;
        /** Se está usando el teclado: con el mouse no hace falta señalar el punto elegido. */
        this._inUse = false;
        this._vertex = null;
        /** Hacia dónde se tira, en la pantalla: como lo da camera.project(). Null si no se tomó la cuerda. */
        this._target = null;

        canvas.addEventListener('focus', () => {
            this._inUse = canvas.matches(':focus-visible');
        });
        canvas.addEventListener('blur', () => this._leave());
        canvas.addEventListener('pointerdown', () => this._leave());
        canvas.addEventListener('keydown', (e) => this._onKey(e));
    }

    /** @returns {string|null} KeyMode; null si no se está usando el teclado */
    get mode() {
        if (!this._inUse) return null;
        if (!this.camera.canGrab) return KeyMode.RIDE;
        if (!this._session.graspable) return KeyMode.FOUR;
        return this._pulling ? KeyMode.PULL : KeyMode.CHOOSE;
    }

    /** El vértice elegido para tirar, o null. Al principio, el que está más adelante. */
    get vertex() {
        if (!this._inUse || !this._session.graspable || !this.camera.canGrab) return null;
        this._vertex ??= this._frontOf(0);
        return this._vertex;
    }

    /** Olvida el vértice elegido (cambió el nudo). */
    forget() {
        this._vertex = null;
        this._target = null;
    }

    /** La sesión puede haberla soltado por su cuenta: al cargar otro nudo, o al pasar a 4D. */
    get _pulling() {
        return this._target !== null && this._session.grabbedVertex !== null;
    }

    _leave() {
        this._inUse = false;
        this._release();
    }

    _release() {
        if (this._pulling) this._session.release();
        this._target = null;
    }

    /** @param {KeyboardEvent} e */
    _onKey(e) {
        if (e.ctrlKey || e.metaKey || !this._act(e)) return;
        e.preventDefault();
        this._inUse = true;
    }

    /**
     * @param {KeyboardEvent} e
     * @returns {boolean} si la tecla era de acá
     */
    _act({key, altKey, shiftKey, repeat}) {
        const arrow = arrowOf(key);
        if (key === 'Enter') {
            if (!repeat) this._toggle();
            return true;
        }
        if (this._pulling) {
            if (arrow) this._pull(arrow);
            else if (key === 'Escape') this._release();
            else return false;
            return true;
        }
        if (arrow) {
            if (altKey) this._turnKnot(arrow);
            else if (shiftKey) this._walk(arrow);
            else this.camera.rotate(TURN_STEP * arrow[0], TURN_STEP * arrow[1]);
        } else if (key === '+') this.camera.zoom(1 / ZOOM_STEP);
        else if (key === '-') this.camera.zoom(ZOOM_STEP);
        else return false;
        return true;
    }

    /** Toma la cuerda del vértice elegido, o la suelta. */
    _toggle() {
        if (this._pulling) {
            this._session.drop();
            this._target = null;
            return;
        }
        this._inUse = true;
        const {vertex} = this;
        if (vertex === null) return;
        this._target = this.camera.project(this._pointOf(vertex));
        this._session.grab(vertex, this._pointOf(vertex));
    }

    /** @param {readonly number[]} arrow — de arrowOf() */
    _pull([dx, dy]) {
        const limited = (v) => Math.max(-PULL_LIMIT, Math.min(PULL_LIMIT, v));
        const x = limited(this._target.x + PULL_STEP * dx / this.camera.aspect);
        const y = limited(this._target.y + PULL_STEP * dy);
        this._target = {...this._target, x, y};
        this._session.grab(this._session.grabbedVertex, this.camera.unproject(x, y, this._target.depth));
    }

    /** Lo que está adelante va hacia donde apunta la flecha. @param {readonly number[]} arrow — de arrowOf() */
    _turnKnot([dx, dy]) {
        const {right, up} = this.camera.basis;
        this._session.rotate(up, TURN_STEP * dx);
        this._session.rotate(right, -TURN_STEP * dy);
    }

    /**
     * Elige otro vértice: a los costados, sobre la misma cuerda; hacia arriba o abajo, en otra.
     * @param {readonly number[]} arrow — de arrowOf()
     */
    _walk([along, across]) {
        this._inUse = true;
        const {vertex} = this;
        if (vertex === null) return;
        const {components, componentOf} = this._session.knot, current = componentOf[vertex];
        if (across !== 0) {
            const other = (current + across + components.length) % components.length;
            if (other !== current) this._vertex = this._frontOf(other);
            return;
        }
        const {start, count} = components[current], step = Math.max(1, Math.round(count / ROPE_STEPS));
        this._vertex = start + (vertex - start + along * step + count) % count;
    }

    /** El vértice de una cuerda que está más cerca de la cámara. @param {number} component */
    _frontOf(component) {
        const {start, count} = this._session.knot.components[component];
        let front = start, nearest = Infinity;
        for (let i = start; i < start + count; i++) {
            const {depth} = this.camera.project(this._pointOf(i));
            if (depth < nearest) [front, nearest] = [i, depth];
        }
        return front;
    }

    /** @param {number} vertex @returns {number[]} xyz */
    _pointOf(vertex) {
        return [...this._session.knot.positions.subarray(3 * vertex, 3 * vertex + 3)];
    }
}
