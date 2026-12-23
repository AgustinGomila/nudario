/** CelticDialog — La ventana para armar un nudo céltico: la grilla, qué nudo es, y verlo en 3D. */

import {celticEntry} from '../core/knots/entries.js';
import {CelticEditor} from './celtic-editor.js';
import {identityText} from './knot-text.js';
import {ElementId, findElement, OptionGroup} from './page.js';
import {STRINGS} from './strings.js';

/** Los elementos de la ventana, como los pide CelticEditor. */
const EDITOR = Object.freeze({
    BOARD: ElementId.CELTIC_BOARD, COLUMNS: ElementId.CELTIC_COLUMNS, COLUMNS_NAME: ElementId.CELTIC_COLUMNS_NAME,
    ROWS: ElementId.CELTIC_ROWS, ROWS_NAME: ElementId.CELTIC_ROWS_NAME, CLEAR: ElementId.CELTIC_CLEAR,
});

const TEXT = STRINGS.celtic;

export class CelticDialog {
    /**
     * @param {Document} document
     * @param {(id: string) => void} onShow — ver el nudo en 3D
     */
    constructor(document, onShow) {
        const find = (id) => findElement(document, id);
        this._dialog = find(ElementId.CELTIC);
        this._status = find(ElementId.CELTIC_STATUS);
        this._show = find(ElementId.CELTIC_SHOW);
        /** @type {import('../core/knots/entries.js').DrawnEntry|null} */
        this._entry = null;
        this._editor = new CelticEditor(document, EDITOR, OptionGroup.CELTIC_LAYOUT, (pattern, drawing) => {
            this._entry = celticEntry(pattern);
            this._show.disabled = !this._entry;
            this._status.textContent = [
                TEXT.summary(drawing.curves.length, drawing.crossings.length),
                this._entry ? identityText(this._entry.identity) : TEXT.tooClose,
            ].join(' ');
        });
        const symmetric = find(ElementId.CELTIC_SYMMETRIC);
        this._editor.symmetric = symmetric.checked;
        symmetric.addEventListener('change', () => {
            this._editor.symmetric = symmetric.checked;
        });
        this._show.addEventListener('click', () => {
            this._dialog.close();
            onShow(this._entry.id);
        });
        find(ElementId.CELTIC_CLOSE).addEventListener('click', () => this._dialog.close());
    }

    /** @param {import('../core/knots/celtic.js').CelticPattern|null} pattern — para seguirla; null: la última */
    open(pattern) {
        if (pattern) this._editor.show(pattern);
        this._dialog.showModal();
    }
}
