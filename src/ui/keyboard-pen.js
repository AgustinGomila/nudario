/**
 * KeyboardPen — Dibujar una cuerda con el teclado: se mueve una cruz con las flechas y se marcan puntos, y la cuerda
 * pasa por ellos.
 */

import {planeDistance} from '../core/geometry/vectors.js';
import {BOARD, smoothCurve} from '../core/knots/drawing.js';
import {NAMESPACE, PRESS_KEYS} from './diagram-svg.js';
import {arrowOf} from './keys.js';
import {CssClass} from './page.js';

/** Cuánto se mueve la cruz por pulsación, en el cuadro (BOARD), y con Mayúsculas. */
const STEP = 40, FINE_STEP = 10;
/** Con menos puntos no hay una curva cerrada. */
export const MIN_POINTS = 3;
/** La cruz, alrededor del origen. */
const CROSS = 'M-24 0H24M0 -24V24';

export class KeyboardPen {
    /**
     * @param {SVGSVGElement} board
     * @param {Object} actions
     * @param {(count: number) => void} actions.onChange — cuántos puntos hay marcados
     * @param {(stroke: import('../core/knots/drawing.js').PlanePoint[]) => void} actions.onStroke — la cuerda ya
     *   cerrada
     */
    constructor(board, {onChange, onStroke}) {
        this._board = board;
        this._onChange = onChange;
        this._onStroke = onStroke;
        this._inUse = false;
        this._cursor = [BOARD / 2, BOARD / 2];
        /** @type {import('../core/knots/drawing.js').PlanePoint[]} */
        this._points = [];
        /** Para poner sobre el dibujo: la cruz y la cuerda en curso. */
        this.element = board.ownerDocument.createElementNS(NAMESPACE, 'g');
        [this._line, this._cross] = [CssClass.PREVIEW, CssClass.PEN].map((className) => {
            const path = board.ownerDocument.createElementNS(NAMESPACE, 'path');
            path.setAttribute('class', className);
            this.element.append(path);
            return path;
        });
        this._cross.setAttribute('d', CROSS);
        board.addEventListener('keydown', (e) => this._onKey(e));
        board.addEventListener('focus', () => this._use(board.matches(':focus-visible')));
        board.addEventListener('blur', () => this._use(false));
        board.addEventListener('pointerdown', () => {
            this.clear();
            this._use(false);
        });
        this._draw();
    }

    /** Olvida los puntos marcados. */
    clear() {
        this._points = [];
        this._draw();
    }

    /** @param {boolean} inUse — si hay que mostrar la cruz */
    _use(inUse) {
        this._inUse = inUse;
        this._draw();
    }

    /** @param {KeyboardEvent} e */
    _onKey(e) {
        // Los cruces están adentro del cuadro, y tienen sus teclas
        if (e.target !== this._board || e.ctrlKey || e.metaKey || e.altKey) return;
        const arrow = arrowOf(e.key), {length} = this._points;
        if (arrow) this._move(arrow, e.shiftKey ? FINE_STEP : STEP);
        else if (PRESS_KEYS.includes(e.key)) {
            if (!e.repeat) this._mark();
        } else if (length && e.key === 'Backspace') this._change(this._points.slice(0, -1));
        // Sin puntos, Escape cierra la ventana
        else if (length && e.key === 'Escape') this._change([]);
        else return;
        e.preventDefault();
        this._use(true);
    }

    /**
     * @param {readonly number[]} arrow — de arrowOf()
     * @param {number} step
     */
    _move([dx, dy], step) {
        // En el cuadro, y crece hacia abajo
        this._cursor = [this._cursor[0] + step * dx, this._cursor[1] - step * dy]
            .map((v) => Math.max(0, Math.min(BOARD, v)));
    }

    /** Marca un punto; en el mismo lugar que el último, o de vuelta en el primero, cierra la cuerda. */
    _mark() {
        const points = this._points, near = (point) => point && planeDistance(point, this._cursor) < FINE_STEP;
        const again = near(points.at(-1));
        if (points.length >= MIN_POINTS && (again || near(points[0]))) {
            const curve = smoothCurve(points);
            this._change([]);
            this._onStroke([...curve, curve[0]]);
        } else if (!again) this._change([...points, this._cursor]);
    }

    /** @param {import('../core/knots/drawing.js').PlanePoint[]} points */
    _change(points) {
        this._points = points;
        this._onChange(points.length);
    }

    _draw() {
        const curve = this._points.length ? smoothCurve([...this._points, this._cursor]) : [];
        this._line.setAttribute('d', curve.length ? `M${curve.map((point) => point.join(' ')).join('L')}Z` : '');
        this._cross.setAttribute('transform', `translate(${this._cursor.join(' ')})`);
        this._cross.style.display = this._inUse ? '' : 'none';
    }
}
