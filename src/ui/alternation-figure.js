/** AlternationFigure — Dos nudos de ocho cruces, uno alternante y otro no, con las marcas de dónde deja de alternar. */

import {ENCYCLOPEDIA} from '../core/knots/encyclopedia.js';
import {findCrossings, FRONT} from '../core/topology/crossings.js';
import {drawThumbnail} from '../render/thumbnail.js';
import {pointAt} from './chirality-bench.js';
import {Item} from './encyclopedia-page.js';
import {findElement, TheoryId} from './page.js';
import {STRINGS} from './strings.js';

/** El último alternante de ocho cruces en las tablas, y el primero que no lo es. */
export const COMPARED = Object.freeze(['8₁₈', '8₁₉']);
/** Píxeles de lado de cada dibujo: el doble de lo que mide en la página. */
const DRAWING_SIZE = 480;
/** Grosor de la cuerda y medidas de las marcas, respecto del lado del dibujo. */
const ROPE = 0.04, MARK_RADIUS = 0.06, MARK_LINE = 0.008;

/**
 * Los cruces a los que la cuerda llega por arriba cuando en el anterior también pasó por arriba.
 * @param {import('../core/knots/knot.js').Knot} knot — visto de frente
 * @returns {number[]} vértice + fracción del lado
 */
export function repeatedOvers(knot) {
    const crossings = findCrossings(knot, FRONT);
    return knot.components.flatMap((_, c) => {
        const passes = crossings.flatMap(({over, under, overComponent, underComponent}) => [
            ...(overComponent === c ? [{at: over, isOver: true}] : []),
            ...(underComponent === c ? [{at: under, isOver: false}] : []),
        ]).sort((a, b) => a.at - b.at);
        return passes.filter(({isOver}, i) => isOver && passes.at(i - 1).isOver).map(({at}) => at);
    });
}

/** El nudo de un símbolo, redondeado como en el catálogo. @param {string} symbol */
export function roundedKnot(symbol) {
    const item = new Item(ENCYCLOPEDIA.find((entry) => entry.symbol === symbol));
    item.prepare();
    return item.knot;
}

export class AlternationFigure {
    /** @param {Document} document — con los elementos de theory.html */
    constructor(document) {
        this._window = document.defaultView;
        this._container = findElement(document, TheoryId.ALTERNATION);
        this._items = COMPARED.map((symbol) => {
            const knot = roundedKnot(symbol), repeats = repeatedOvers(knot);
            const figure = document.createElement('figure'), canvas = document.createElement('canvas');
            const caption = document.createElement('figcaption');
            canvas.width = canvas.height = DRAWING_SIZE;
            canvas.setAttribute('role', 'img');
            caption.textContent = canvas.ariaLabel = STRINGS.theory.alternation(symbol, repeats.length);
            figure.append(canvas, caption);
            this._container.append(figure);
            return {knot, canvas, points: repeats.map((at) => pointAt(knot, at))};
        });
    }

    /** @param {string[]} colors — CSS, de las cuerdas en el tema en uso */
    paint(colors) {
        const {color} = this._window.getComputedStyle(this._container);
        for (const {knot, canvas, points} of this._items) {
            drawThumbnail(canvas, knot, colors, {
                line: ROPE, marks: {points, color, radius: MARK_RADIUS, line: MARK_LINE},
            });
        }
    }
}
