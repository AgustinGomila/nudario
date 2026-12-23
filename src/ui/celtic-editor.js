/**
 * CelticEditor — La grilla para armar una trama céltica: se elige su forma y su tamaño, y cada toque en un lugar pasa
 * de cruce a muro parado, a muro acostado y otra vez a cruce. La usan la ventana de la app y la página de teoría.
 */

import {
    celticDrawing, Layout, LIMITS, Mark, placeOnBoard, plainPattern, resized, spotsOf, symmetricSpots, withMark,
} from '../core/knots/celtic.js';
import {BOARD, pointAt} from '../core/knots/drawing.js';
import {planeDistance} from '../core/geometry/vectors.js';
import {PRESS_KEYS} from './diagram-svg.js';
import {CssClass, findElement, optionsOf} from './page.js';
import {createSvg, createSwitch, pathOf, strandPaths} from './strand-paths.js';
import {STRINGS} from './strings.js';

/** Medidas en pasos de la grilla: el grosor de la cuerda, el del muro, y el radio de un lugar para tocarlo. */
const ROPE = 0.36, WALL = 0.09, REACH = 0.62;
/** Corte a cada lado de un cruce, en grosores de la cuerda. */
const CUT = 0.85;
/** Medio largo de un muro, en pasos, y en cuántos tramos se dibuja: en una rueda puede ser un arco. */
const WALL_HALF = 0.62, WALL_STEPS = 8;
/** Con qué se empieza, por Layout: una sola cuerda. */
const INITIAL_SIZES = Object.freeze({[Layout.PANEL]: [4, 3], [Layout.WHEEL]: [5, 2]});

const TEXT = STRINGS.celtic, MARK_COUNT = Object.keys(Mark).length;

/**
 * Los elementos de la página que usa.
 * @typedef {Object} EditorIds
 * @property {string} BOARD
 * @property {string} COLUMNS
 * @property {string} COLUMNS_NAME
 * @property {string} ROWS
 * @property {string} ROWS_NAME
 * @property {string} CLEAR
 */

export class CelticEditor {
    /**
     * @param {Document} document
     * @param {EditorIds} ids
     * @param {string} group — OptionGroup, el de las formas de la grilla
     * @param {(pattern: import('../core/knots/celtic.js').CelticPattern,
     *   drawing: import('../core/knots/drawing.js').Drawing) => void} onChange
     */
    constructor(document, ids, group, onChange) {
        const find = (id) => findElement(document, id);
        this._document = document;
        this._board = find(ids.BOARD);
        this._columns = find(ids.COLUMNS);
        this._columnsName = find(ids.COLUMNS_NAME);
        this._rows = find(ids.ROWS);
        this._rowsName = find(ids.ROWS_NAME);
        this._clear = find(ids.CLEAR);
        this._layouts = optionsOf(document, group);
        this._onChange = onChange;
        /** Si un toque cambia también los lugares simétricos. */
        this.symmetric = false;
        /** Por Layout: la última trama, para volver a ella. */
        this._patterns = new Map(Object.entries(INITIAL_SIZES)
            .map(([layout, size]) => [layout, plainPattern(layout, ...size)]));
        this._board.setAttribute('viewBox', `0 0 ${BOARD} ${BOARD}`);
        for (const option of this._layouts) {
            option.addEventListener('change', () => this.show(this._patterns.get(option.value)));
        }
        for (const range of [this._columns, this._rows]) {
            range.addEventListener('input', () => this.show(
                resized(this._pattern, this._columns.valueAsNumber, this._rows.valueAsNumber)));
        }
        this._clear.addEventListener('click', () => {
            const {layout, columns, rows} = this._pattern;
            this.show(plainPattern(layout, columns, rows));
        });
        this.show(this._patterns.get(Layout.PANEL));
    }

    /** @param {import('../core/knots/celtic.js').CelticPattern} pattern */
    show(pattern) {
        const {layout, columns, rows, marks} = pattern, [columnText, rowText] = TEXT.axes[layout];
        this._pattern = pattern;
        this._patterns.set(layout, pattern);
        for (const option of this._layouts) option.checked = option.value === layout;
        for (const [range, limits, value] of [
            [this._columns, LIMITS[layout].columns, columns], [this._rows, LIMITS[layout].rows, rows],
        ]) {
            [range.min, range.max] = limits.map(String);
            range.value = String(value);
        }
        this._columnsName.textContent = columnText(columns);
        this._rowsName.textContent = rowText(rows);
        this._clear.disabled = marks.every((mark) => mark === Mark.CROSSING);
        const drawing = celticDrawing(pattern);
        this._draw(drawing);
        this._onChange(pattern, drawing);
    }

    /** @param {number} k — índice del lugar */
    _turn(k) {
        const spots = this.symmetric ? symmetricSpots(this._pattern, k) : [k];
        this.show(withMark(this._pattern, spots, (this._pattern.marks[k] + 1) % MARK_COUNT));
    }

    /** @param {import('../core/knots/drawing.js').Drawing} drawing */
    _draw(drawing) {
        const {marks} = this._pattern, spots = spotsOf(this._pattern), place = placeOnBoard(this._pattern);
        // Al redibujar se pierde el foco: vuelve al mismo lugar
        const focused = this._switches?.findIndex((element) => element.matches(':focus')) ?? -1;
        // En una rueda, el paso más angosto es el del primer anillo de lugares
        const step = planeDistance(place(0, 1), place(1, 1)), rope = ROPE * step;
        const strands = strandPaths(this._document, drawing, (_, {curve, at}) => {
            const points = drawing.smooth[curve];
            return CUT * rope / planeDistance(pointAt(points, at - 0.5), pointAt(points, at + 0.5));
        });
        for (const path of strands) path.style.strokeWidth = String(rope);
        const walls = spots.flatMap((spot, k) => (
            marks[k] === Mark.CROSSING ? [] : [this._wall(place, spot, marks[k], WALL * step)]));
        this._switches = spots.map(({x, y}, k) => {
            const circle = createSwitch(this._document, place(x, y), REACH * step, TEXT.spot(k + 1, marks[k]));
            circle.addEventListener('click', () => this._turn(k));
            circle.addEventListener('keydown', (e) => {
                if (!PRESS_KEYS.includes(e.key)) return;
                e.preventDefault();
                this._turn(k);
            });
            return circle;
        });
        this._board.replaceChildren(...strands, ...walls, ...this._switches);
        this._switches[focused]?.focus();
    }

    /**
     * @param {ReturnType<typeof placeOnBoard>} place
     * @param {import('../core/knots/celtic.js').Spot} spot
     * @param {number} mark — Mark
     * @param {number} width
     */
    _wall(place, {x, y}, mark, width) {
        const path = createSvg(this._document, 'path', CssClass.WALL);
        path.setAttribute('d', pathOf(Array.from({length: WALL_STEPS + 1}, (_, i) => {
            const along = WALL_HALF * (2 * i / WALL_STEPS - 1);
            return mark === Mark.UPRIGHT ? place(x, y + along) : place(x + along, y);
        })));
        path.style.strokeWidth = String(width);
        return path;
    }
}
