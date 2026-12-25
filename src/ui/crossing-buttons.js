/** CrossingButtons — Un botón sobre cada cruce de las paredes, para cambiarlo con el puntero, el dedo o el teclado. */

import {CssClass, PlaceProperty} from './page.js';
import {STRINGS} from './strings.js';

/**
 * @typedef {Object} CrossingPlace
 * @property {number} x — −1..1
 * @property {number} y — −1..1, hacia arriba
 * @property {number} wall — índice de la pared
 * @property {import('../core/topology/crossings.js').Crossing} crossing
 */

export class CrossingButtons {
    /**
     * @param {HTMLElement} container — cubre el lienzo
     * @param {(place: CrossingPlace) => void} onChoose
     */
    constructor(container, onChoose) {
        this._container = container;
        this._onChoose = onChoose;
        /** @type {{button: HTMLButtonElement, place: CrossingPlace|null}[]} */
        this._items = [];
    }

    /**
     * @param {CrossingPlace[]} places — uno por botón; los que sobran se esconden
     * @param {string} action — CrossingAction: lo que hacen
     */
    show(places, action) {
        while (this._items.length < places.length) this._add();
        this._items.forEach((item, i) => {
            item.place = places[i] ?? null;
            item.button.hidden = !item.place;
            if (!item.place) return;
            const {x, y, wall} = item.place, label = STRINGS.changed.button[action](wall);
            item.button.style.setProperty(PlaceProperty.X, `${50 * (x + 1)}%`);
            item.button.style.setProperty(PlaceProperty.Y, `${50 * (1 - y)}%`);
            if (item.button.ariaLabel !== label) item.button.ariaLabel = label;
        });
    }

    /**
     * El cruce más cercano al puntero: donde hay varios juntos, los botones se pisan.
     * @param {MouseEvent} event
     */
    _nearest({clientX, clientY}) {
        const {left, top, width, height} = this._container.getBoundingClientRect();
        const distance = ({x, y}) => Math.hypot(
            left + width * (x + 1) / 2 - clientX, top + height * (1 - y) / 2 - clientY);
        return this._items.map(({place}) => place).filter(Boolean)
            .reduce((best, place) => (!best || distance(place) < distance(best) ? place : best), null);
    }

    _add() {
        const button = this._container.ownerDocument.createElement('button'), item = {button, place: null};
        button.type = 'button';
        button.className = CssClass.CROSSING_BUTTON;
        button.addEventListener('click', (e) => {
            // Con el teclado no hay lugar que mirar: es el que tiene el foco
            const place = e.detail > 0 ? this._nearest(e) : item.place;
            if (place) this._onChoose(place);
        });
        this._container.append(button);
        this._items.push(item);
    }
}
