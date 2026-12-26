/**
 * LivePanel — Un cuadro que flota sobre el dibujo, con lo que cambia mientras el nudo se mueve.
 *
 * Se arrastra desde su título, o se mueve con las flechas; al tocarlo se pliega. Solo sabe dónde está y si está
 * abierto: lo que muestra lo pone cada quien en su cuerpo (ShapeCharts, DiagnosticsPanel).
 */

import {findElement} from './page.js';

/**
 * Abierto o plegado. Mientras no se elija, depende del lugar: con poco, abierto taparía el nudo.
 * @enum {string}
 */
export const LiveFold = Object.freeze({AUTO: 'auto', OPEN: 'open', FOLDED: 'folded'});

/** Hasta este ancho de ventana arranca plegado. */
const NARROW = '(max-width: 1100px)';
/** Píxeles que hay que mover el puntero para que sea arrastrar, y no tocar. */
const DRAG_START = 4;
/** Lo que se mueve con cada flecha, como parte del lugar libre. */
const KEY_STEP = 0.1;
const ARROWS = Object.freeze({ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]});

/**
 * Los id de sus partes en la página.
 * @typedef {Object} LiveParts
 * @property {string} root
 * @property {string} title
 * @property {string} body
 */

/**
 * @typedef {Object} LivePlace
 * @property {number} x — 0..1, del borde izquierdo al derecho del dibujo
 * @property {number} y — ídem, de arriba abajo
 */

export class LivePanel {
    /**
     * @param {Document} document
     * @param {LiveParts} parts
     * @param {LivePlace & {fold: string}} initial — `fold`: LiveFold
     * @param {Object} actions
     * @param {(place: LivePlace) => void} actions.onMove — se lo dejó en otro lugar
     * @param {(fold: string) => void} actions.onFold — LiveFold
     */
    constructor(document, {root, title: titleId, body}, {x, y, fold}, {onMove, onFold}) {
        this._root = findElement(document, root);
        this._title = findElement(document, titleId);
        this._body = findElement(document, body);
        this._onMove = onMove;
        this._onFold = onFold;
        /** El arrastre en curso: dónde se apoyó el puntero, y dónde estaba el cuadro. */
        this._drag = null;
        /** Recién se lo arrastró: el toque que sigue no lo pliega. */
        this._dragged = false;
        /** @type {LivePlace} */
        this._at = {x, y};
        this._place(x, y);
        const roomy = !document.defaultView.matchMedia(NARROW).matches;
        this._unfold(fold === LiveFold.AUTO ? roomy : fold === LiveFold.OPEN);
        const title = this._title;
        title.addEventListener('pointerdown', (e) => this._start(e));
        title.addEventListener('pointermove', (e) => this._follow(e));
        for (const type of ['pointerup', 'pointercancel']) title.addEventListener(type, () => this._drop());
        title.addEventListener('keydown', (e) => this._onKey(e));
        title.addEventListener('click', () => {
            if (!this._dragged) this._toggle();
            this._dragged = false;
        });
    }

    /** Se ve lo que hay adentro. */
    get isOpen() {
        return !this._root.hidden && !this._body.hidden;
    }

    /** @param {boolean} on */
    show(on) {
        this._root.hidden = !on;
    }

    /** @param {number} x @param {number} y — LivePlace */
    _place(x, y) {
        const inside = (v) => Math.min(1, Math.max(0, v));
        this._at = {x: inside(x), y: inside(y)};
        this._root.style.setProperty('--at-x', String(this._at.x));
        this._root.style.setProperty('--at-y', String(this._at.y));
    }

    /** @param {boolean} open */
    _unfold(open) {
        this._title.ariaExpanded = String(open);
        this._body.hidden = !open;
    }

    _toggle() {
        const open = this._body.hidden;
        this._unfold(open);
        this._onFold(open ? LiveFold.OPEN : LiveFold.FOLDED);
    }

    /** @param {PointerEvent} e */
    _start(e) {
        if (!e.isPrimary || e.button !== 0) return;
        this._dragged = false;
        this._drag = {from: [e.clientX, e.clientY], ...this._at};
        this._title.setPointerCapture(e.pointerId);
    }

    /** @param {PointerEvent} e */
    _follow(e) {
        if (!this._drag) return;
        const {from, x, y} = this._drag, moved = [e.clientX - from[0], e.clientY - from[1]];
        if (!this._dragged && Math.hypot(...moved) < DRAG_START) return;
        this._dragged = true;
        const room = this._root.parentElement;
        const free = [room.clientWidth - this._root.offsetWidth, room.clientHeight - this._root.offsetHeight];
        // Donde no sobra lugar, no hay para dónde moverlo
        this._place(...[x, y].map((v, axis) => (free[axis] > 0 ? v + moved[axis] / free[axis] : v)));
    }

    _drop() {
        if (this._drag && this._dragged) this._onMove(this._at);
        this._drag = null;
    }

    /** @param {KeyboardEvent} e */
    _onKey(e) {
        const arrow = ARROWS[e.key];
        if (!arrow) return;
        e.preventDefault();
        this._place(this._at.x + KEY_STEP * arrow[0], this._at.y + KEY_STEP * arrow[1]);
        this._onMove(this._at);
    }
}
