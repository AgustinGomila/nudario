/** RopeButtons — En un enlace, un botón del color de cada cuerda: para quitarla, o para elegir una. */

import {CssClass, ROPE_COLOR} from './page.js';

export class RopeButtons {
    /**
     * @param {HTMLElement} group — donde van
     * @param {Object} options
     * @param {(number: number) => string} options.label — qué hace el de esa cuerda; se cuentan desde 1
     * @param {(index: number) => void} options.onPress
     */
    constructor(group, {label, onPress}) {
        this._group = group;
        this._label = label;
        this._onPress = onPress;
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
     * @param {string[]} colors — CSS, uno por cuerda; vacío: no se muestra ninguno
     * @param {number|null} [chosen] — la cuerda elegida; null: los botones no eligen
     */
    show(colors, chosen = null) {
        const shown = [...colors, chosen].join();
        if (shown === this._shown) return;
        this._shown = shown;
        this._group.hidden = colors.length === 0;
        while (this._buttons.length < colors.length) this._add();
        this._buttons.forEach((button, k) => {
            button.hidden = k >= colors.length;
            if (button.hidden) return;
            button.style.setProperty(ROPE_COLOR, colors[k]);
            if (chosen !== null) button.setAttribute('aria-pressed', String(k === chosen));
        });
    }

    _add() {
        const button = this._group.ownerDocument.createElement('button'), index = this._buttons.length;
        button.type = 'button';
        button.className = CssClass.ROPE;
        button.ariaLabel = this._label(index + 1);
        button.addEventListener('click', () => this._onPress(index));
        this._group.append(button);
        this._buttons.push(button);
    }
}
