/** MoveLabels — Carteles que marcan cada movimiento de Reidemeister donde pasó y se desvanecen. */

import {CssClass} from './page.js';
import {STRINGS} from './strings.js';

export class MoveLabels {
    /** @param {HTMLElement} container — cubre el lienzo */
    constructor(container) {
        this._container = container;
        this._labels = [];
    }

    /** @param {{type: number, change: number, x: number, y: number, opacity: number}[]} moves — x, y en −1..1 */
    show(moves) {
        while (this._labels.length < moves.length) {
            const label = this._container.ownerDocument.createElement('span');
            label.className = CssClass.MOVE;
            this._container.append(label);
            this._labels.push(label);
        }
        this._labels.forEach((label, i) => {
            label.hidden = i >= moves.length;
            if (label.hidden) return;
            const {type, change, x, y, opacity} = moves[i], text = STRINGS.move(type, change);
            if (label.textContent !== text) label.textContent = text;
            label.style.left = `${50 * (x + 1)}%`;
            label.style.top = `${50 * (1 - y)}%`;
            label.style.opacity = opacity.toFixed(2);
        });
    }
}
