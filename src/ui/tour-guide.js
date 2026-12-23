/**
 * TourGuide — El cartel debajo del dibujo que acompaña un recorrido, y la lista para elegir uno.
 *
 * Solo lleva la cuenta de los pasos y muestra sus textos: la app pone el nudo y las opciones.
 */

import {ElementId, findElement} from './page.js';
import {STRINGS} from './strings.js';
import {tourLink, TOURS} from './tours.js';

export class TourGuide {
    /**
     * @param {Document} document
     * @param {Object} actions
     * @param {(step: import('./tours.js').TourStep, fresh: boolean) => void} actions.onStep — `fresh`: el nudo, desde
     *   su forma inicial
     * @param {() => void} actions.onEnd
     */
    constructor(document, {onStep, onEnd}) {
        this._onStep = onStep;
        this._onEnd = onEnd;
        const find = (id) => findElement(document, id);
        this._card = find(ElementId.TOUR);
        this._title = find(ElementId.TOUR_TITLE);
        this._count = find(ElementId.TOUR_COUNT);
        this._body = find(ElementId.TOUR_TEXT);
        this._more = find(ElementId.TOUR_MORE);
        this._previous = find(ElementId.TOUR_PREVIOUS);
        this._next = find(ElementId.TOUR_NEXT);
        /** @type {string|null} TourId */
        this._tour = null;
        this._index = 0;
        this._previous.addEventListener('click', () => this._go(this._index - 1));
        this._next.addEventListener('click', () => {
            if (this._index + 1 < this._steps.length) this._go(this._index + 1);
            else this.end();
        });
        find(ElementId.TOUR_CLOSE).addEventListener('click', () => this.end());
        find(ElementId.TOURS).append(...Object.keys(TOURS).map((id) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = STRINGS.tours[id].title;
            button.addEventListener('click', () => this.start(id));
            return button;
        }));
    }

    get _steps() {
        return TOURS[this._tour].steps;
    }

    /** @param {string} id — TourId */
    start(id) {
        this._tour = id;
        this._card.hidden = false;
        this._title.textContent = STRINGS.tours[id].title;
        this._more.href = tourLink(id);
        this._go(0);
        // El botón que lo empezó puede haber quedado en un tema que ya no se ve
        this._next.focus();
    }

    /** Queda el nudo del último paso visto; las opciones las devuelve la app a como estaban. */
    end() {
        if (!this._tour) return;
        this._tour = null;
        this._card.hidden = true;
        this._onEnd();
    }

    /**
     * Si se eligió un nudo que no es el del paso, el texto ya no habla de lo que se ve.
     * @param {string} id
     */
    knotChanged(id) {
        if (this._tour && this._steps[this._index].knot !== id) this.end();
    }

    /** @param {number} index */
    _go(index) {
        const {steps: texts} = STRINGS.tours[this._tour], last = index + 1 === texts.length;
        this._index = index;
        this._count.textContent = STRINGS.tourStep(index + 1, texts.length);
        this._body.textContent = texts[index];
        this._more.hidden = !last;
        this._next.textContent = last ? STRINGS.tourEnd : STRINGS.tourNext;
        // Un botón que se apaga pierde el foco, y el teclado quedaría en ningún lado
        if (index === 0 && this._previous.matches(':focus')) this._next.focus();
        this._previous.disabled = index === 0;
        this._onStep(this._steps[index], index === 0);
    }
}
