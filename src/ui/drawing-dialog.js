/**
 * DrawingDialog — La ventana para dibujar un nudo: trazos a mano alzada, y un toque en cada cruce para cambiarlo.
 * Con el teclado, se marcan los puntos por donde pasa la cuerda (KeyboardPen).
 *
 * Dice en el momento qué nudo es. El dibujo queda al cerrarla, para seguir con él.
 */

import {planeDistance} from '../core/geometry/vectors.js';
import {
    BOARD, closeStroke, createDrawing, flipCrossing, HAND_CROSSINGS, MAX_CROSSINGS, pointAt,
} from '../core/knots/drawing.js';
import {drawnEntry} from '../core/knots/entries.js';
import {crossingName, PRESS_KEYS} from './diagram-svg.js';
import {KeyboardPen, MIN_POINTS} from './keyboard-pen.js';
import {identityText} from './knot-text.js';
import {CssClass, ElementId, findElement} from './page.js';
import {createSvg, createSwitch, pathOf, strandPaths} from './strand-paths.js';
import {STRINGS} from './strings.js';

/**
 * Distancias en el cuadro (BOARD): hasta dónde un toque es en un cruce, y cuánto se mueve un toque sin ser un trazo.
 */
const TOUCH = 45, STILL = 15;
/**
 * Corte de la hebra de abajo a cada lado del cruce, en puntos de la curva; crece si se cruzan en diagonal, hasta un
 * tope.
 */
const CUT = 2.8, MAX_CUT = 9;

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
        this._preview = createSvg(document, 'path', CssClass.PREVIEW);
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
            // Si el dibujo salió de un nudo armado, puede seguir con más cruces que los que se aceptan a mano
            this._set(curves.length ? createDrawing(curves, this._drawing, MAX_CROSSINGS) : null);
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
        else this._status.textContent = TEXT.rejected(HAND_CROSSINGS);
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
        const arcs = this._drawing ? strandPaths(this._document, this._drawing,
            (k) => CUT / Math.max(this._sine(k), CUT / MAX_CUT)) : [];
        this._switches = (this._drawing?.crossings ?? []).map(({point}, k) => {
            const circle = createSwitch(this._document, point, TOUCH / 2, TEXT.flip(crossingName(k)));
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
}
