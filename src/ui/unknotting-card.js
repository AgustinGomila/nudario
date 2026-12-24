/**
 * UnknottingCard — El cartel del desafío de desanudar: los niveles, la cuenta de cambios y cómo va.
 *
 * El nudo lo pone la app, y la cuenta viene con él: acá solo se guarda en cuáles se llegó al mínimo.
 */

import {LEVELS, originOf, Progress, progressOf} from '../core/games/unknotting.js';
import {findEntry} from '../core/knots/entries.js';
import {knotText} from './knot-text.js';
import {currentKnotId} from './old-addresses.js';
import {CssClass, ElementId, findElement, OverlayPage} from './page.js';
import {STRINGS} from './strings.js';

const UNKNOTTING_KEY = 'nudario-unknotting';
/** La sección de la teoría que sigue el tema. */
const SECTION = 'cambiar';

export class UnknottingCard {
    /**
     * @param {Document} document
     * @param {Object} actions
     * @param {(id: string) => void} actions.onLevel — poner ese nudo, desde el comienzo
     * @param {() => void} actions.onEnd
     */
    constructor(document, {onLevel, onEnd}) {
        this._onLevel = onLevel;
        this._onEnd = onEnd;
        const find = (id) => findElement(document, id);
        this._card = find(ElementId.UNKNOTTING);
        this._count = find(ElementId.UNKNOTTING_COUNT);
        this._text = find(ElementId.UNKNOTTING_TEXT);
        /** @type {import('../core/games/unknotting.js').Level|null} */
        this._level = null;
        this._solved = readSolved();
        this._buttons = LEVELS.map((level) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = CssClass.LEVEL;
            button.addEventListener('click', () => this._start(level));
            return button;
        });
        find(ElementId.UNKNOTTING_LEVELS).append(...this._buttons);
        find(ElementId.UNKNOTTING_MORE).href = `${OverlayPage.THEORY}.html#${SECTION}`;
        find(ElementId.UNKNOTTING_OPEN).addEventListener('click', () => {
            const level = LEVELS.find(({id}) => !this._solved.has(id)) ?? LEVELS[0];
            this._start(level);
            // El botón que lo abrió queda en un tema que ya no se ve
            this._buttons[LEVELS.indexOf(level)].focus();
        });
        find(ElementId.UNKNOTTING_AGAIN).addEventListener('click', () => this._start(this._level));
        find(ElementId.UNKNOTTING_NEXT).addEventListener('click', () => {
            this._start(LEVELS[(LEVELS.indexOf(this._level) + 1) % LEVELS.length]);
        });
        find(ElementId.UNKNOTTING_CLOSE).addEventListener('click', () => this.end());
    }

    /** @param {import('../core/games/unknotting.js').Level} level */
    _start(level) {
        this._level = level;
        this._card.hidden = false;
        this._onLevel(level.id);
        // En el celular van en una fila que se desliza
        this._buttons[LEVELS.indexOf(level)].scrollIntoView({block: 'nearest', inline: 'center'});
    }

    /** Queda el nudo como está. */
    end() {
        if (!this._level) return;
        this._level = null;
        this._card.hidden = true;
        this._onEnd();
    }

    /**
     * Cambió el nudo en pantalla. Si no salió del que hay que desanudar, el desafío termina.
     * @param {NonNullable<ReturnType<typeof findEntry>>
     *   |import('../core/knots/entries.js').ChangedEntry} entry
     */
    knotChanged(entry) {
        if (!this._level) return;
        const {id, count} = originOf(entry);
        if (id !== this._level.id) {
            this.end();
            return;
        }
        const progress = progressOf(this._level, entry);
        if (progress === Progress.MINIMUM && !this._solved.has(id)) {
            this._solved.add(id);
            saveSolved(this._solved);
        }
        this._count.textContent = STRINGS.unknotting.count(count);
        this._text.textContent = STRINGS.unknotting.progress[progress](count);
        this._showLevels();
    }

    _showLevels() {
        LEVELS.forEach((level, k) => {
            const button = this._buttons[k], entry = findEntry(level.id), solved = this._solved.has(level.id);
            button.textContent = STRINGS.unknotting.level(entry.symbol, solved);
            button.ariaLabel = STRINGS.unknotting.levelLabel(knotText(entry).name, solved);
            button.setAttribute('aria-pressed', String(level === this._level));
        });
    }
}

/** @returns {Set<string>} ids de los niveles resueltos; vacío si no hay nada, o no se entiende */
function readSolved() {
    try {
        const saved = JSON.parse(localStorage.getItem(UNKNOTTING_KEY));
        const ids = Array.isArray(saved) ? saved.map((id) => currentKnotId(String(id))) : [];
        return new Set(LEVELS.map(({id}) => id).filter((id) => ids.includes(id)));
    } catch {
        return new Set();
    }
}

/** @param {Set<string>} solved */
function saveSolved(solved) {
    try {
        localStorage.setItem(UNKNOTTING_KEY, JSON.stringify([...solved]));
    } catch { /* sin almacenamiento, dura hasta cerrar la página */
    }
}
