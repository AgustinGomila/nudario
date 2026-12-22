/** WallLabels — El eje y la cantidad de cruces de cada pared, sobre el dibujo. */

import {STRINGS} from './strings.js';

export class WallLabels {
    /** @param {HTMLElement} container — cubre el lienzo */
    constructor(container) {
        this._container = container;
        this._labels = [];
    }

    /** @param {{axis: string, crossings: number, uncolored: boolean, x: number, y: number, opacity: number}[]} walls — x, y en −1..1 */
    show(walls) {
        while (this._labels.length < walls.length) {
            const label = this._container.ownerDocument.createElement('span');
            this._container.append(label);
            this._labels.push(label);
        }
        this._labels.forEach((label, i) => {
            label.hidden = i >= walls.length;
            if (label.hidden) return;
            const {axis, crossings, uncolored, x, y, opacity} = walls[i];
            const text = STRINGS.wall(axis, crossings, uncolored);
            if (label.textContent !== text) label.textContent = text;
            label.style.left = `${50 * (x + 1)}%`;
            label.style.top = `${50 * (1 - y)}%`;
            label.style.opacity = opacity.toFixed(2);
        });
    }
}
