/**
 * DrawingDialog — La ventana para dibujar un nudo: trazos a mano alzada, y un toque en cada cruce para cambiarlo.
 * Con el teclado, se marcan los puntos por donde pasa la cuerda (KeyboardPen).
 *
 * Dice en el momento qué nudo es. El dibujo queda al cerrarla, para seguir con él.
 */

import {planeDistance} from '../core/geometry/vectors.js';
import {
    BOARD, closeStroke, createDrawing, flipCrossing, MAX_CROSSINGS, pointAt, visitsOf,
} from '../core/knots/drawing.js';
import {drawnEntry} from '../core/knots/entries.js';
import {crossingName, NAMESPACE, PRESS_KEYS} from './diagram-svg.js';
import {KeyboardPen, MIN_POINTS} from './keyboard-pen.js';
import {identityText} from './knot-text.js';
import {CssClass, ElementId, findElement} from './page.js';
import {STRINGS} from './strings.js';
import {ColorProperty} from './theme.js';

/**
 * Distancias en el cuadro (BOARD): hasta dónde un toque es en un cruce, y cuánto se mueve un toque sin ser un trazo.
 */
const TOUCH = 45, STILL = 15;
/**
 * Corte de la hebra de abajo a cada lado del cruce, en puntos de la curva; crece si se cruzan en diagonal, hasta un
 * tope.
 */
const CUT = 2.8, MAX_CUT = 9;
/** Puntos por unidad de recorrido con que se dibuja un arco. */
const DENSITY = 2;

const TEXT = STRINGS.drawing;

export class DrawingDialog {
    /**
     * @param {Document} document
     * @param {(id: string) => void} onShow — ver el dibujo en 3D
     */
    constructor(document, onShow) {
        const find = (id) => findElement(document, id);
        this._document = document;
        this._dialog = find(ElementId.DRAWING);
        this._board = find(ElementId.DRAWING_BOARD);
        this._status = find(ElementId.DRAWING_STATUS);
        this._undo = find(ElementId.DRAWING_UNDO);
        this._clear = find(ElementId.DRAWING_CLEAR);
        this._show = find(ElementId.DRAWING_SHOW);
        this._board.setAttribute('viewBox', `0 0 ${BOARD} ${BOARD}`);
        /** @type {import('../core/knots/drawing.js').Drawing|null} */
        this._drawing = null;
        /** @type {import('../core/knots/entries.js').DrawnEntry|null} */
        this._entry = null;
        /** El trazo en curso. @type {import('../core/knots/drawing.js').PlanePoint[]|null} */
        this._stroke = null;
        this._preview = this._create('path', CssClass.PREVIEW);
        this._pen = new KeyboardPen(this._board, {
            onChange: (count) => {
                this._status.textContent = count ? TEXT.marking(count, count >= MIN_POINTS) : this._describe();
            },
            onStroke: (stroke) => this._add(stroke),
        });

        this._board.addEventListener('pointerdown', (e) => this._down(e));
        this._board.addEventListener('pointermove', (e) => this._move(e));
        this._board.addEventListener('pointerup', () => this._up());
        this._board.addEventListener('pointercancel', () => this._drop());
        this._undo.addEventListener('click', () => {
            const curves = this._drawing.curves.slice(0, -1);
            this._set(curves.length ? createDrawing(curves, this._drawing) : null);
        });
        this._clear.addEventListener('click', () => this._set(null));
        this._show.addEventListener('click', () => {
            this._dialog.close();
            onShow(this._entry.id);
        });
        find(ElementId.DRAWING_CLOSE).addEventListener('click', () => this._dialog.close());
        this._set(null);
    }

    /** @param {import('../core/knots/drawing.js').Drawing|null} drawing — para seguirlo; null: el último */
    open(drawing) {
        if (drawing) this._set(drawing);
        this._dialog.showModal();
    }

    // ─── Trazos ───────────────────────────────────────────────────────────

    /** @param {PointerEvent} e */
    _down(e) {
        if (e.button !== 0) return;
        // El segundo dedo no dibuja: anula el trazo
        if (this._stroke) {
            this._drop();
            return;
        }
        this._board.setPointerCapture(e.pointerId);
        this._pointer = e.pointerId;
        this._stroke = [this._pointAt(e)];
    }

    /** @param {PointerEvent} e */
    _move(e) {
        if (!this._stroke || e.pointerId !== this._pointer) return;
        this._stroke.push(this._pointAt(e));
        this._preview.setAttribute('d', pathOf(this._stroke));
        this._board.append(this._preview);
    }

    _up() {
        const stroke = this._stroke;
        this._drop();
        if (!stroke) return;
        const [start] = stroke;
        if (stroke.every((point) => planeDistance(point, start) < STILL)) this._touch(start);
        else this._add(stroke);
    }

    _drop() {
        this._stroke = null;
        this._preview.remove();
    }

    /** @param {import('../core/knots/drawing.js').PlanePoint[]} stroke */
    _add(stroke) {
        const curve = closeStroke(stroke);
        if (!curve) {
            this._status.textContent = TEXT.tooShort;
            return;
        }
        const drawing = createDrawing([...this._drawing?.curves ?? [], curve], this._drawing);
        if (drawing) this._set(drawing);
        else this._status.textContent = TEXT.rejected(MAX_CROSSINGS);
    }

    /** Cambia el cruce más cercano, si se tocó alguno. @param {import('../core/knots/drawing.js').PlanePoint} point */
    _touch(point) {
        const distances = this._drawing?.crossings.map((crossing) => planeDistance(crossing.point, point)) ?? [];
        const nearest = Math.min(...distances);
        if (nearest <= TOUCH) this._flip(distances.indexOf(nearest));
    }

    /** @param {number} k — índice del cruce */
    _flip(k) {
        this._set(flipCrossing(this._drawing, k));
    }

    /**
     * Lugar del puntero en el cuadro.
     * @param {PointerEvent} e
     * @returns {import('../core/knots/drawing.js').PlanePoint}
     */
    _pointAt({clientX, clientY}) {
        const {x, y} = new DOMPoint(clientX, clientY).matrixTransform(this._board.getScreenCTM().inverse());
        return [x, y].map((v) => Math.max(0, Math.min(BOARD, v)));
    }

    // ─── Dibujo ───────────────────────────────────────────────────────────

    /** @param {import('../core/knots/drawing.js').Drawing|null} drawing — null: vacío */
    _set(drawing) {
        this._drawing = drawing;
        this._entry = drawing && drawnEntry(drawing);
        this._undo.disabled = this._clear.disabled = !drawing;
        this._show.disabled = !this._entry;
        this._status.textContent = this._describe();
        this._pen.clear();
        this._draw();
    }

    /** Qué es el dibujo. */
    _describe() {
        if (!this._drawing) return TEXT.empty;
        return this._entry ? identityText(this._entry.identity) : TEXT.tooClose;
    }

    _draw() {
        // Al redibujar se pierde el foco: vuelve al mismo cruce
        const focused = this._switches?.findIndex((element) => element.matches(':focus')) ?? -1;
        const {smooth, crossings} = this._drawing ?? {smooth: [], crossings: []};
        const arcs = smooth.flatMap((curve, c) => this._arcsOf(c).map(({from, to}) => {
            const path = this._create('path', CssClass.STRAND), steps = Math.max(1, Math.ceil((to - from) * DENSITY));
            path.style.stroke = `var(${ColorProperty.STRANDS[c % ColorProperty.STRANDS.length]})`;
            path.setAttribute('d', pathOf(
                Array.from({length: steps + 1}, (_, k) => pointAt(curve, from + k * (to - from) / steps))));
            return path;
        }));
        this._switches = crossings.map(({point: [x, y]}, k) => {
            const circle = this._create('circle', CssClass.SWITCH);
            for (const [name, value] of Object.entries({
                cx: x, cy: y, r: TOUCH / 2, tabindex: 0, role: 'button', 'aria-label': TEXT.flip(crossingName(k)),
            })) circle.setAttribute(name, String(value));
            circle.addEventListener('keydown', (e) => {
                if (!PRESS_KEYS.includes(e.key)) return;
                e.preventDefault();
                this._flip(k);
            });
            return circle;
        });
        this._board.replaceChildren(...arcs, ...this._switches, this._pen.element);
        this._switches[focused]?.focus();
    }

    /**
     * Los tramos de una cuerda entre un paso por abajo y el siguiente.
     * @param {number} c — índice de la curva
     * @returns {{from: number, to: number}[]} como en pointAt()
     */
    _arcsOf(c) {
        const {smooth, crossings} = this._drawing, {length} = smooth[c], visits = visitsOf(crossings, c);
        const cuts = visits.flatMap(({at, k, over}, i) => {
            if (over) return [];
            // Hasta la mitad del camino al cruce vecino: más allá se cortaría otro
            const before = at - (visits[i - 1]?.at ?? visits.at(-1).at - length);
            const after = (visits[i + 1]?.at ?? visits[0].at + length) - at;
            const cut = CUT / Math.max(this._sine(k), CUT / MAX_CUT);
            return [{from: at - Math.min(cut, before / 2), to: at + Math.min(cut, after / 2)}];
        });
        if (cuts.length === 0) return [{from: 0, to: length}];
        return cuts.map(({to}, i) => ({from: to, to: cuts[i + 1]?.from ?? cuts[0].from + length}));
    }

    /** Seno del ángulo con que se cruzan las dos hebras. @param {number} k — índice del cruce */
    _sine(k) {
        const {smooth, crossings} = this._drawing;
        const [[ax, ay], [bx, by]] = [crossings[k].first, crossings[k].second].map(({curve, at}) => {
            const [from, to] = [pointAt(smooth[curve], at - 1), pointAt(smooth[curve], at + 1)];
            const length = planeDistance(from, to) || 1;
            return [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
        });
        return Math.abs(ax * by - ay * bx);
    }

    /**
     * @param {string} name — etiqueta de SVG
     * @param {string} className
     */
    _create(name, className) {
        const element = this._document.createElementNS(NAMESPACE, name);
        element.setAttribute('class', className);
        return element;
    }
}

/**
 * @param {import('../core/knots/drawing.js').PlanePoint[]} points
 */
function pathOf(points) {
    return `M${points.map((point) => point.map((v) => v.toFixed(1)).join(' ')).join('L')}`;
}
