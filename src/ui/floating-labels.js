/** FloatingLabels — Carteles sobre el dibujo, en el lugar de la pantalla que se les diga. */

import {PlaceProperty} from './page.js';

/** El espacio que sigue al punto que separa dos frases. */
const PHRASE_BREAK = /(?<=·) /;

/**
 * @typedef {Object} LabelPlace
 * @property {number} x — −1..1
 * @property {number} y — −1..1, hacia arriba
 * @property {number} opacity
 */

/** @template T — los datos de cada cartel */
export class FloatingLabels {
    /**
     * @param {HTMLElement} container — cubre el lienzo
     * @param {(item: T) => string} textOf — el texto de cada cartel
     * @param {string} [className] — CssClass
     */
    constructor(container, textOf, className = '') {
        this._container = container;
        this._textOf = textOf;
        this._className = className;
        this._labels = [];
    }

    /** @param {(T & LabelPlace)[]} items — uno por cartel; los que sobran se esconden */
    show(items) {
        while (this._labels.length < items.length) this._addLabel();
        this._labels.forEach((label, i) => {
            label.hidden = i >= items.length;
            if (label.hidden) return;
            const {x, y, opacity} = items[i], text = this._textOf(items[i]);
            if (label.textContent !== text) this._write(label, text);
            label.style.setProperty(PlaceProperty.X, `${50 * (x + 1)}%`);
            label.style.setProperty(PlaceProperty.Y, `${50 * (1 - y)}%`);
            label.style.opacity = opacity.toFixed(2);
        });
    }

    /**
     * Pone cada frase en su elemento: si el cartel no entra en un renglón, se parte entre frases.
     * @param {HTMLElement} label
     * @param {string} text
     */
    _write(label, text) {
        label.replaceChildren(...text.split(PHRASE_BREAK).flatMap((phrase, i) => {
            const element = label.ownerDocument.createElement('span');
            element.textContent = phrase;
            return i === 0 ? [element] : [' ', element];
        }));
    }

    _addLabel() {
        const label = this._container.ownerDocument.createElement('span');
        if (this._className) label.className = this._className;
        this._container.append(label);
        this._labels.push(label);
    }
}
