/** RopeButtons — Sobre el dibujo de un enlace, un botón del color de cada cuerda, para quitarla. */

import {CssClass, ElementId, findElement, ROPE_COLOR} from './page.js';
import {STRINGS} from './strings.js';

export class RopeButtons {
    /**
     * @param {Document} document
     * @param {(index: number) => void} onRemove
     */
    constructor(document, onRemove) {
        this._group = findElement(document, ElementId.ROPES);
        this._onRemove = onRemove;
        /** @type {HTMLButtonElement[]} */
        this._buttons = [];
        /** Lo último que se mostró. */
        this._shown = '';
    }

    /** La cuerda del botón que se está señalando, con el puntero o el teclado; null si ninguna. */
    get pointed() {
        const index = this._buttons.findIndex((button) => !button.hidden && button.matches(':hover, :focus-visible'));
        return index < 0 ? null : index;
    }

    /**
     * Se llama en cada cuadro.
     * @param {string[]} colors — CSS, uno por cuerda; vacío: no hay ninguna que quitar
     */
    show(colors) {
        const shown = colors.join();
        if (shown === this._shown) return;
        this._shown = shown;
        this._group.hidden = colors.length === 0;
        while (this._buttons.length < colors.length) this._add();
        this._buttons.forEach((button, k) => {
            button.hidden = k >= colors.length;
            if (!button.hidden) button.style.setProperty(ROPE_COLOR, colors[k]);
        });
    }

    _add() {
        const button = this._group.ownerDocument.createElement('button'), index = this._buttons.length;
        button.type = 'button';
        button.className = CssClass.ROPE;
        button.ariaLabel = STRINGS.removal.button(index + 1);
        button.addEventListener('click', () => this._onRemove(index));
        this._group.append(button);
        this._buttons.push(button);
    }
}
