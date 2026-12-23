/** CelticBench — La grilla de la página de teoría: cuántas cuerdas salen, y qué cambia con cada muro. */

import {celticId, Mark, plainStrandCount} from '../core/knots/celtic.js';
import {CelticEditor} from './celtic-editor.js';
import {findElement, OptionGroup, TheoryId} from './page.js';
import {STRINGS} from './strings.js';

/** Los elementos de la página, como los pide CelticEditor. */
const EDITOR = Object.freeze({
    BOARD: TheoryId.CELTIC_BOARD, COLUMNS: TheoryId.CELTIC_COLUMNS, COLUMNS_NAME: TheoryId.CELTIC_COLUMNS_NAME,
    ROWS: TheoryId.CELTIC_ROWS, ROWS_NAME: TheoryId.CELTIC_ROWS_NAME, CLEAR: TheoryId.CELTIC_CLEAR,
});

const TEXT = STRINGS.theory.celtic;

export class CelticBench {
    /** @param {Document} document — con los elementos de teoria.html */
    constructor(document) {
        const result = findElement(document, TheoryId.CELTIC_RESULT);
        const link = findElement(document, TheoryId.CELTIC_OPEN), app = link.getAttribute('href');
        new CelticEditor(document, EDITOR, OptionGroup.THEORY_CELTIC_LAYOUT, (pattern, {curves, crossings}) => {
            const walls = pattern.marks.filter((mark) => mark !== Mark.CROSSING).length;
            const summary = STRINGS.celtic.summary(curves.length, crossings.length);
            result.textContent = walls ? TEXT.walls(walls, plainStrandCount(pattern), summary)
                : TEXT.plain[pattern.layout](pattern.columns, pattern.rows, plainStrandCount(pattern), summary);
            link.setAttribute('href', `${app}#${celticId(pattern)}`);
        });
    }
}
