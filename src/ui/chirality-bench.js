/**
 * ChiralityBench — Un trébol y su imagen en el espejo, que se giran para compararlos.
 *
 * El espejo está entre los dos. A media vuelta, cada uno tiene justo la silueta del otro, pero con arriba y abajo
 * cambiados en los tres cruces: ahí se detiene un momento y los marca.
 */

import {buildKnot, catalogEntry} from '../core/knots/catalog.js';
import {findCrossings, FRONT, signedCrossings} from '../core/topology/crossings.js';
import {drawThumbnail} from '../render/thumbnail.js';
import {findElement, TheoryId} from './page.js';
import {STRINGS} from './strings.js';

const KNOT = 'trefoil';
/** Píxeles de lado de cada dibujo: el doble de lo que mide en la página. */
const DRAWING_SIZE = 480;
/** Grosor de la cuerda y medidas de las marcas de los cruces, respecto del lado del dibujo. */
const ROPE = 0.05, MARK_RADIUS = 0.085, MARK_LINE = 0.008;
/** Lo que tarda cada media vuelta, y lo que se queda quieto entre una y otra. */
const HALF_TURN_MS = 2200, HOLD_MS = 3000;
/** El eje del giro: paralelo al espejo, y en el plano de la página. */
const UP = Object.freeze([0, 1, 0]);

/** @enum {string} — REST: todavía no se giró; HALF: detenido a media vuelta; DONE: ya volvió */
export const TurnStage = Object.freeze({REST: 'rest', TURNING: 'turning', HALF: 'half', DONE: 'done'});

/**
 * Cómo está un nudo que se empezó a girar.
 * @param {number} elapsed — milisegundos desde que empezó
 * @returns {{angle: number, stage: string}} radianes, y TurnStage
 */
export function turnAt(elapsed) {
    if (elapsed < HALF_TURN_MS) return {angle: Math.PI * ease(elapsed / HALF_TURN_MS), stage: TurnStage.TURNING};
    const after = elapsed - HALF_TURN_MS - HOLD_MS;
    if (after < 0) return {angle: Math.PI, stage: TurnStage.HALF};
    if (after < HALF_TURN_MS) return {angle: Math.PI * (1 + ease(after / HALF_TURN_MS)), stage: TurnStage.TURNING};
    return {angle: 0, stage: TurnStage.DONE};
}

/** Arranca y frena de a poco. @param {number} t — 0..1 */
const ease = (t) => t * t * (3 - 2 * t);

/** El trébol del catálogo y su imagen en el espejo, en el orden en que se muestran. */
export function mirrorPair() {
    const knot = buildKnot(catalogEntry(KNOT));
    return [knot, knot.mirrored()];
}

/**
 * El nudo girado; el original no cambia.
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {number} angle — radianes
 */
export function turned(knot, angle) {
    const copy = knot.clone();
    copy.rotate(UP, angle);
    return copy;
}

/**
 * Uno de los dos nudos en la página.
 * @typedef {Object} Item
 * @property {import('../core/knots/knot.js').Knot} knot — sin girar
 * @property {number} extent — lo que se aleja del centro, para que al girar no cambie de tamaño
 * @property {HTMLCanvasElement} canvas
 * @property {HTMLButtonElement} button
 */

export class ChiralityBench {
    /** @param {Document} document — con los elementos de teoria.html */
    constructor(document) {
        this._document = document;
        this._window = document.defaultView;
        this._result = findElement(document, TheoryId.CHIRALITY_RESULT);
        this._colors = [];
        /** @type {Item|null} el que está girando: de a uno, para que siempre haya con qué comparar */
        this._turning = null;
        this._items = mirrorPair().map((knot) => this._createItem(knot));
        this._show(TurnStage.REST);
    }

    /** @param {string[]} colors — CSS, de las cuerdas en el tema en uso */
    paint(colors) {
        this._colors = colors;
        for (const item of this._items) if (item !== this._turning) this._draw(item, 0, this._stage === TurnStage.HALF);
    }

    /**
     * @param {import('../core/knots/knot.js').Knot} knot
     * @returns {Item}
     */
    _createItem(knot) {
        const {sum} = signedCrossings(findCrossings(knot, FRONT), knot.components.length);
        const name = STRINGS.theory.chirality.name(sum), create = (tag) => this._document.createElement(tag);
        const figure = create('figure'), canvas = create('canvas'), caption = create('figcaption');
        const button = create('button');
        canvas.width = canvas.height = DRAWING_SIZE;
        canvas.setAttribute('role', 'img');
        canvas.ariaLabel = name;
        caption.textContent = name;
        button.type = 'button';
        button.textContent = STRINGS.theory.chirality.turn;
        button.ariaLabel = STRINGS.theory.chirality.turnOne(name);
        const item = {knot, extent: knot.radius(), canvas, button};
        button.addEventListener('click', () => this._start(item));
        figure.append(canvas, caption, button);
        findElement(this._document, TheoryId.CHIRALITY).append(figure);
        return item;
    }

    /** @param {Item} item */
    _start(item) {
        if (this._turning) return;
        this._turning = item;
        // El que gira no se apaga: perdería el foco
        for (const {button} of this._items) button.disabled = button !== item.button;
        this._window.requestAnimationFrame((start) => this._onFrame(item, start, start));
    }

    /**
     * @param {Item} item — el que gira
     * @param {number} start — milisegundos, cuándo empezó
     * @param {number} time — ídem, del cuadro
     */
    _onFrame(item, start, time) {
        const {angle, stage} = turnAt(time - start), half = stage === TurnStage.HALF;
        const [other] = this._items.filter((one) => one !== item);
        this._draw(item, angle, half);
        if (stage !== this._stage) {
            this._show(stage);
            this._draw(other, 0, half);
        }
        if (stage !== TurnStage.DONE) {
            this._window.requestAnimationFrame((next) => this._onFrame(item, start, next));
            return;
        }
        this._turning = null;
        for (const {button} of this._items) button.disabled = false;
    }

    /** @param {string} stage — TurnStage */
    _show(stage) {
        this._stage = stage;
        this._result.textContent = STRINGS.theory.chirality.stages[stage];
    }

    /**
     * @param {Item} item
     * @param {number} angle — radianes
     * @param {boolean} marked — con sus cruces marcados
     */
    _draw({knot, extent, canvas}, angle, marked) {
        const shown = turned(knot, angle);
        drawThumbnail(canvas, shown, this._colors, {line: ROPE, extent, marks: marked ? this._marks(shown) : null});
    }

    /**
     * Las marcas de los cruces, para drawThumbnail.
     * @param {import('../core/knots/knot.js').Knot} knot
     */
    _marks(knot) {
        const points = findCrossings(knot, FRONT).map(({over}) => pointAt(knot, over));
        const {color} = this._window.getComputedStyle(this._result);
        return {points, color, radius: MARK_RADIUS, line: MARK_LINE};
    }
}

/**
 * Un punto de la cuerda, visto de frente.
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {number} at — vértice + fracción del lado
 * @returns {number[]} xy
 */
export function pointAt({positions: p, next}, at) {
    const from = Math.floor(at), to = next[from], t = at - from;
    return [0, 1].map((c) => p[3 * from + c] + t * (p[3 * to + c] - p[3 * from + c]));
}
