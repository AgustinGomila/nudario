/**
 * PointerControls — Traduce puntero, rueda y pellizco a acciones sobre la cuerda y la cámara.
 *
 * Arrastrar la cuerda tira de ella; arrastrar el fondo gira la vista; con Alt, en cualquier parte, gira el nudo en su
 * lugar; la rueda o dos dedos acercan. Viajando con la canica, arrastrar es mirar alrededor. Salvo Alt, sirve igual con
 * mouse, lápiz o dedo.
 */

/** Distancia máxima a la cuerda, en píxeles, para agarrarla. */
const PICK_DISTANCE = Object.freeze({mouse: 14, pen: 18, touch: 28});
/** Radianes por píxel, y zoom por unidad de rueda. */
const ROTATE_SPEED = 0.008;
const WHEEL_SPEED = 0.0012;
/** @enum {string} — MOVE: sobre el fondo */
const Cursor = Object.freeze({MOVE: 'move', GRAB: 'grab', GRABBING: 'grabbing'});

export class PointerControls {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {import('../render/orbit-camera.js').OrbitCamera|import('../render/ride-camera.js').RideCamera} camera
     * @param {import('./knot-session.js').KnotSession} session
     */
    constructor(canvas, camera, session) {
        this._canvas = canvas;
        /** Durante el viaje con la canica es otra. */
        this.camera = camera;
        this._session = session;
        this._pointers = new Map();
        this._grabDepth = 0;
        /** El arrastre en curso gira el nudo: empezó con Alt. */
        this._turning = false;
        /** Vértice bajo el puntero, o null. */
        this.hoveredVertex = null;

        canvas.addEventListener('pointerdown', (e) => this._down(e));
        canvas.addEventListener('pointermove', (e) => this._move(e));
        for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, (e) => this._up(e));
        canvas.addEventListener('pointerleave', () => this._hover(null));
        canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            this.camera.zoom(Math.exp(e.deltaY * WHEEL_SPEED));
        }, {passive: false});
    }

    /** Olvida el vértice señalado (cambió el nudo). */
    reset() {
        this._session.release();
        this._hover(null);
    }

    /** Deja de señalar un vértice. */
    forgetHover() {
        this._hover(null);
    }

    /**
     * Agarra la cuerda, o empieza a girar la vista o el nudo.
     * @param {PointerEvent} e
     */
    _down(e) {
        if (e.button !== 0) return;
        this._canvas.setPointerCapture(e.pointerId);
        this._pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
        if (this._pointers.size > 1) {
            this._turning = false;
            // El segundo dedo convierte el gesto en zoom
            this._session.release();
            return;
        }
        this._turning = e.altKey;
        const hit = this._turning ? null : this._pick(e);
        this._hover(hit?.vertex ?? null);
        if (hit) {
            this._grabDepth = hit.depth;
            this._session.grab(hit.vertex, this._pointAt(e));
        }
        this._updateCursor();
    }

    /** @param {PointerEvent} e */
    _move(e) {
        const last = this._pointers.get(e.pointerId);
        if (!last) {
            if (e.pointerType === 'mouse') this._hover(this._pick(e)?.vertex ?? null);
            return;
        }
        if (this._pointers.size > 1) {
            const before = this._spread();
            this._pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
            this.camera.zoom(before / Math.max(1, this._spread()));
            return;
        }
        const turnX = (e.clientX - last.x) * ROTATE_SPEED, turnY = (e.clientY - last.y) * ROTATE_SPEED;
        if (this._session.grabbedVertex !== null) this._session.grab(this._session.grabbedVertex, this._pointAt(e));
        else if (this._turning) this._turnKnot(turnX, turnY);
        else this.camera.rotate(-turnX, turnY);
        this._pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
    }

    /** @param {PointerEvent} e */
    _up(e) {
        if (!this._pointers.delete(e.pointerId)) return;
        // Si el navegador cortó el gesto, no se la soltó ahí
        if (e.type === 'pointerup') this._session.drop();
        else this._session.release();
        this._updateCursor();
    }

    /**
     * Gira el nudo sobre los ejes de la pantalla: lo que está adelante sigue al puntero.
     * @param {number} turnX — radianes, por lo que se movió el puntero en horizontal
     * @param {number} turnY — ídem, en vertical
     */
    _turnKnot(turnX, turnY) {
        const {right, up} = this.camera.basis;
        this._session.rotate(up, turnX);
        this._session.rotate(right, turnY);
    }

    /**
     * Vértice más cercano al puntero en pantalla; entre los que están a mano, el de adelante.
     * @param {PointerEvent} e
     */
    _pick(e) {
        if (!this._session.graspable || !this.camera.canGrab) return null;
        const {width, height} = this._canvas.getBoundingClientRect();
        const {x, y} = this._normalized(e);
        const max = PICK_DISTANCE[e.pointerType] ?? PICK_DISTANCE.mouse;
        const {positions: p, vertexCount} = this._session.knot;
        let best = null;
        for (let i = 0; i < vertexCount; i++) {
            const s = this.camera.project([p[3 * i], p[3 * i + 1], p[3 * i + 2]]);
            const distance = Math.hypot((s.x - x) * width / 2, (s.y - y) * height / 2);
            if (distance > max) continue;
            // Un lado de diferencia en profundidad pesa como un píxel de distancia
            const score = distance + s.depth;
            if (!best || score < best.score) best = {vertex: i, depth: s.depth, score};
        }
        return best;
    }

    /**
     * Punto del espacio bajo el puntero, a la profundidad de donde se agarró.
     * @param {PointerEvent} e
     */
    _pointAt(e) {
        const {x, y} = this._normalized(e);
        return this.camera.unproject(x, y, this._grabDepth);
    }

    /**
     * Lugar del puntero sobre el dibujo: x, y en −1..1, con y hacia arriba.
     * @param {PointerEvent} e
     */
    _normalized(e) {
        const {left, top, width, height} = this._canvas.getBoundingClientRect();
        return {x: 2 * (e.clientX - left) / width - 1, y: 1 - 2 * (e.clientY - top) / height};
    }

    _spread() {
        const [a, b] = [...this._pointers.values()];
        return Math.hypot(a.x - b.x, a.y - b.y);
    }

    /** @param {number|null} vertex — el que está bajo el puntero */
    _hover(vertex) {
        this.hoveredVertex = vertex;
        this._updateCursor();
    }

    _updateCursor() {
        const down = this._pointers.size > 0;
        this._canvas.style.cursor = down ? Cursor.GRABBING : this.hoveredVertex !== null ? Cursor.GRAB : Cursor.MOVE;
    }
}
