/** BraidBench — El banco de la página de teoría para armar una trenza y ver en qué nudo se cierra. */

import {braidId, MAX_LETTERS, withStrands} from '../core/knots/braid.js';
import {braidEntry} from '../core/knots/entries.js';
import {braidText, crossingPlaces, drawBraid} from './braid-figure.js';
import {PRESS_KEYS} from './diagram-svg.js';
import {identityText} from './knot-text.js';
import {CssClass, findElement, TheoryId} from './page.js';
import {createSwitch} from './strand-paths.js';
import {STRINGS} from './strings.js';

/** Con la que se empieza: con un cruce más es el ocho. @type {Readonly<import('../core/knots/braid.js').Braid>} */
export const FIRST_BRAID = Object.freeze({strands: 3, word: Object.freeze([1, -2, 1])});
/** Radio de un cruce para tocarlo, respecto de la separación entre hebras. */
const REACH = 0.5;

const TEXT = STRINGS.theory.braidBench;

export class BraidBench {
    /** @param {Document} document — con los elementos de theory.html */
    constructor(document) {
        const find = (id) => findElement(document, id);
        this._document = document;
        this._board = find(TheoryId.BRAID_BOARD);
        this._letters = find(TheoryId.BRAID_LETTERS);
        this._strands = find(TheoryId.BRAID_STRANDS);
        this._strandsName = find(TheoryId.BRAID_STRANDS_NAME);
        this._result = find(TheoryId.BRAID_RESULT);
        this._undo = find(TheoryId.BRAID_UNDO);
        this._clear = find(TheoryId.BRAID_CLEAR);
        this._link = find(TheoryId.BRAID_OPEN);
        this._app = this._link.getAttribute('href');
        this._strands.addEventListener('input', () => {
            this._show(withStrands(this._braid, this._strands.valueAsNumber));
        });
        this._undo.addEventListener('click', () => this._write(this._braid.word.slice(0, -1)));
        this._clear.addEventListener('click', () => this._write([]));
        this._show(FIRST_BRAID);
    }

    /** @param {readonly number[]} word — los cruces, con las mismas hebras */
    _write(word) {
        this._show({...this._braid, word});
    }

    /** @param {import('../core/knots/braid.js').Braid} braid */
    _show(braid) {
        const {strands, word} = braid;
        if (strands !== this._braid?.strands) this._showLetters(strands);
        this._braid = braid;
        this._strands.value = String(strands);
        this._strandsName.textContent = TEXT.strands(strands);
        for (const button of this._letters.children) button.disabled = word.length === MAX_LETTERS;
        this._undo.disabled = this._clear.disabled = word.length === 0;
        this._draw();
        this._link.hidden = word.length === 0;
        if (word.length === 0) {
            this._result.textContent = TEXT.empty(strands);
            return;
        }
        const {identity} = braidEntry(braid);
        this._result.textContent = `${braidText(braid)}. ${identityText(identity)}`;
        this._link.setAttribute('href', `${this._app}#${braidId(braid)}`);
    }

    /** Un botón por cruce posible: arriba los que pasan por encima, y abajo los otros. @param {number} strands */
    _showLetters(strands) {
        const places = Array.from({length: strands - 1}, (_, k) => k + 1);
        this._letters.style.gridTemplateColumns = `repeat(${places.length}, minmax(0, 1fr))`;
        this._letters.replaceChildren(...[1, -1].flatMap((sign) => places.map((place) => {
            const button = this._document.createElement('button'), letter = sign * place;
            button.type = 'button';
            button.textContent = braidText({strands, word: [letter]});
            button.ariaLabel = TEXT.add(button.textContent);
            button.addEventListener('click', () => this._write([...this._braid.word, letter]));
            return button;
        })));
    }

    _draw() {
        const {strands, word} = this._braid;
        // Al redibujar se pierde el foco: vuelve al mismo cruce
        const focused = this._switches?.findIndex((element) => element.matches(':focus')) ?? -1;
        drawBraid(this._board, this._braid);
        this._switches = crossingPlaces(word).map((center, row) => {
            const name = braidText({strands, word: [word[row]]});
            const circle = createSwitch(this._document, center, REACH, TEXT.flip(row + 1, name));
            const flip = () => this._write(word.with(row, -word[row]));
            circle.addEventListener('click', flip);
            circle.addEventListener('keydown', (e) => {
                if (!PRESS_KEYS.includes(e.key)) return;
                e.preventDefault();
                flip();
            });
            return circle;
        });
        this._board.append(...this._switches);
        this._board.classList.add(CssClass.BRAID);
        this._switches[focused]?.focus();
    }
}
