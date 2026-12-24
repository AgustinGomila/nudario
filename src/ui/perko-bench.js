/**
 * PerkoBench — El par de Perko en la teoría: un diagrama se convierte en el otro, que queda al lado para comparar.
 *
 * Se lo puede ver andar o recorrerlo a mano. Un círculo marca dónde acaba de haber un movimiento de Reidemeister.
 */

import {PERKO_PAIR, perkoKnot, perkoPath} from '../core/knots/perko-pair.js';
import {MoveType} from '../core/topology/reidemeister.js';
import {drawThumbnail, flatExtent} from '../render/thumbnail.js';
import {pointAt} from './chirality-bench.js';
import {findElement, TheoryId} from './page.js';
import {STRINGS} from './strings.js';

/** Píxeles de lado de cada dibujo: el doble de lo que mide en la página. */
const DRAWING_SIZE = 660;
/** Grosor de la cuerda y medidas de la marca, respecto del lado del dibujo. */
const ROPE = 0.032, MARK_RADIUS = 0.05, MARK_LINE = 0.007;
/** Vértices que se dibujan por cada uno: con los justos se notan las esquinas. */
const SMOOTHNESS = 3;
/** Lo que tarda el recorrido entero. */
const PLAYING_MS = 24000;
/** Momentos que queda a la vista la marca de un movimiento. */
const MARKED_FRAMES = 10;
/** Tiempo por cuadro para calcular el recorrido al abrir la página. */
const COMPUTING_MS = 8;

const TEXT = STRINGS.theory.perko;

export class PerkoBench {
    /** @param {Document} document — con los elementos de theory.html */
    constructor(document) {
        this._document = document;
        this._window = document.defaultView;
        this._button = findElement(document, TheoryId.PERKO_PLAY);
        this._slider = findElement(document, TheoryId.PERKO_POSITION);
        this._result = findElement(document, TheoryId.PERKO_RESULT);
        this._colors = [];
        /** @type {import('../core/knots/perko-pair.js').PerkoFrame[]} vacío hasta que esté calculado */
        this._frames = [];
        this._playing = false;
        this._target = perkoKnot(PERKO_PAIR.to.code);
        /** Uno solo para todo el recorrido, así el dibujo no cambia de tamaño al moverse. */
        this._extent = flatExtent(this._target);
        [this._moving, this._still] = [PERKO_PAIR.from, PERKO_PAIR.to].map(({symbol}) => this._createFigure(symbol));
        this._button.textContent = TEXT.play;
        this._button.addEventListener('click', () => (this._playing ? this._pause() : this._play()));
        this._slider.addEventListener('input', () => {
            this._pause();
            this._show();
        });
        this._compute(perkoPath());
    }

    /** @param {string[]} colors — CSS, de las cuerdas en el tema en uso */
    paint(colors) {
        this._colors = colors;
        this._draw(this._still.canvas, this._target);
        if (this._frames.length > 0) this._show();
    }

    /** @param {string} symbol */
    _createFigure(symbol) {
        const create = (tag) => this._document.createElement(tag);
        const figure = create('figure'), canvas = create('canvas'), caption = create('figcaption');
        canvas.width = canvas.height = DRAWING_SIZE;
        canvas.setAttribute('role', 'img');
        canvas.ariaLabel = TEXT.name(symbol);
        caption.textContent = TEXT.name(symbol);
        figure.append(canvas, caption);
        findElement(this._document, TheoryId.PERKO).append(figure);
        return {canvas, caption};
    }

    /** Calcula un rato por cuadro. @param {ReturnType<typeof perkoPath>} path */
    _compute(path) {
        const end = performance.now() + COMPUTING_MS;
        while (performance.now() < end) {
            const {done, value} = path.next();
            if (!done) continue;
            this._frames = value;
            this._extent = Math.max(...value.map(({knot}) => flatExtent(knot)));
            this._slider.max = String(value.length - 1);
            this._slider.disabled = this._button.disabled = false;
            this.paint(this._colors);
            return;
        }
        this._window.requestAnimationFrame(() => this._compute(path));
    }

    get _position() {
        return Number(this._slider.value);
    }

    _play() {
        const last = this._frames.length - 1;
        if (this._position === last) this._slider.value = '0';
        const from = this._position;
        this._playing = true;
        this._button.textContent = TEXT.pause;
        const onFrame = (start, time) => {
            if (!this._playing) return;
            this._slider.value = String(Math.min(last, Math.round(from + last * (time - start) / PLAYING_MS)));
            this._show();
            if (this._position === last) this._pause();
            else this._window.requestAnimationFrame((next) => onFrame(start, next));
        };
        this._window.requestAnimationFrame((start) => onFrame(start, start));
    }

    _pause() {
        this._playing = false;
        this._button.textContent = TEXT.play;
    }

    /** Muestra el momento que marca el control. */
    _show() {
        const at = this._position, {knot, crossings, sum} = this._frames[at];
        const past = this._frames.slice(0, at + 1).flatMap(({moves}, frame) => moves.map((move) => ({...move, frame})));
        const recent = past.filter(({frame}) => at - frame < MARKED_FRAMES);
        this._draw(this._moving.canvas, knot, recent.map((move) => pointAt(knot, move.at)));
        const counts = Object.values(MoveType).map((type) => past.filter((move) => move.type === type).length);
        const text = TEXT.state({crossings, sum, counts, last: at === this._frames.length - 1});
        this._result.textContent = this._slider.ariaValueText = text;
    }

    /**
     * @param {HTMLCanvasElement} canvas
     * @param {import('../core/knots/knot.js').Knot} knot
     * @param {number[][]} [points] — xy de lo que se marca
     */
    _draw(canvas, knot, points = []) {
        const {color} = this._window.getComputedStyle(this._result);
        drawThumbnail(canvas, knot.refined(SMOOTHNESS), this._colors, {
            line: ROPE, extent: this._extent, marks: {points, color, radius: MARK_RADIUS, line: MARK_LINE},
        });
    }
}
