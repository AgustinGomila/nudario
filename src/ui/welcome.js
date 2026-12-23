/** Welcome — Las tres indicaciones para quien entra por primera vez. */

import {ElementId, findElement} from './page.js';

/** Está en el almacenamiento del navegador desde que se cerró la bienvenida. */
export const WELCOME_KEY = 'nudario-welcome';
const SEEN = 'seen';

export class Welcome {
    /**
     * @param {Document} document
     * @param {Object} actions
     * @param {() => void} actions.onTour — empezar un recorrido
     * @param {() => void} actions.onClose
     */
    constructor(document, {onTour, onClose}) {
        this._card = findElement(document, ElementId.WELCOME);
        this._onClose = onClose;
        findElement(document, ElementId.WELCOME_TOUR).addEventListener('click', onTour);
        findElement(document, ElementId.WELCOME_CLOSE).addEventListener('click', () => this.close());
    }

    /** La muestra si es la primera vez. @returns {boolean} si la mostró */
    greet() {
        this._card.hidden = wasSeen();
        return !this._card.hidden;
    }

    close() {
        if (this._card.hidden) return;
        this._card.hidden = true;
        try {
            localStorage.setItem(WELCOME_KEY, SEEN);
        } catch { /* sin almacenamiento, vuelve a aparecer la próxima vez */
        }
        this._onClose();
    }
}

/** Sin almacenamiento no se sabe: se la muestra. */
function wasSeen() {
    try {
        return localStorage.getItem(WELCOME_KEY) === SEEN;
    } catch {
        return false;
    }
}
