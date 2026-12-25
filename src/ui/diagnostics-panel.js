/**
 * DiagnosticsPanel — Lo que muestra la ventana de diagnóstico: las medidas de ahora, lo que fue pasando y los botones
 * para llevarse el informe. Dónde está la ventana y si está abierta lo sabe LivePanel.
 */

import {CssClass, ElementId, findElement} from './page.js';
import {saveFile} from './save-file.js';
import {STRINGS} from './strings.js';

/** Las que se muestran, con sus decimales y, si tiene, el campo con el vértice en que ocurre. */
const SHOWN = Object.freeze([
    ['step', 0], ['longest', 3, 'longestAt'], ['shortest', 3], ['sharp', 0, 'sharpestAt'], ['clearance', 3],
    ['movement', 4], ['rest', 2], ['shapeStrength', 2], ['pullStrength', 2],
]);
/** Cuántas de las cosas que pasaron se ven. */
const SHOWN_EVENTS = 6;
/** Más seguido no se llega a leer. */
const INTERVAL_MS = 200;
const JSON_TYPE = 'application/json';

const TEXT = STRINGS.diagnostics;

export class DiagnosticsPanel {
    /**
     * @param {Document} document
     * @param {Object} actions
     * @param {() => Object} actions.onReport — el informe completo
     * @param {() => Object} actions.onSummary — lo principal
     */
    constructor(document, {onReport, onSummary}) {
        this._document = document;
        this._events = findElement(document, ElementId.DIAGNOSTICS_EVENTS);
        this._status = findElement(document, ElementId.DIAGNOSTICS_STATUS);
        this._list = findElement(document, ElementId.DIAGNOSTICS_VALUES);
        /** @type {Map<string, HTMLElement>} */
        this._values = new Map(SHOWN.map(([name]) => {
            const label = document.createElement('dt'), value = document.createElement('dd');
            label.textContent = TEXT.fields[name];
            this._list.append(label, value);
            return [name, value];
        }));
        this._last = -Infinity;
        findElement(document, ElementId.DIAGNOSTICS_DOWNLOAD).addEventListener('click', () => {
            saveFile(document, `${TEXT.file}.json`, JSON_TYPE, JSON.stringify(onReport()));
        });
        findElement(document, ElementId.DIAGNOSTICS_COPY).addEventListener('click', () => (
            this._copy(JSON.stringify(onSummary()))));
    }

    /** @param {number} value @param {number} digits — decimales */
    _format(value, digits) {
        return value.toLocaleString(this._document.documentElement.lang, {
            minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false,
        });
    }

    /** @param {string} text */
    async _copy(text) {
        try {
            await navigator.clipboard.writeText(text);
            this._status.textContent = TEXT.copied;
        } catch {
            this._status.textContent = TEXT.notCopied;
        }
    }

    /**
     * Pone al día la ventana, si se ve y ya toca.
     * @param {number} time — milisegundos, del cuadro
     * @param {Object} state
     * @param {Record<string, number|null>|null} state.sample — null: no hay nada que medir
     * @param {{type: string, step: number, vertex: number|null}[]} state.events
     * @param {readonly string[]} state.problems — qué cosas que pasan son problemas
     */
    update(time, {sample, events, problems}) {
        if (time - this._last < INTERVAL_MS || !this._list.checkVisibility()) return;
        this._last = time;
        for (const [name, digits, at] of SHOWN) {
            const value = sample?.[name], text = Number.isFinite(value) ? this._format(value, digits) : '—';
            this._values.get(name).textContent = at && sample && value > 0 ? `${text} · ${sample[at]}` : text;
        }
        const shown = events.slice(-SHOWN_EVENTS).reverse();
        const lines = sample ? shown.map(({type, step, vertex}) => TEXT.event(TEXT.events[type], step, vertex))
            : [TEXT.idle];
        if (lines.join('\n') === [...this._events.children].map((e) => e.textContent).join('\n')) return;
        this._events.replaceChildren(...lines.map((line, k) => {
            const item = this._document.createElement('li');
            item.textContent = line;
            item.classList.toggle(CssClass.PROBLEM, sample !== null && problems.includes(shown[k].type));
            return item;
        }));
    }
}
