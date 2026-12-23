/** EncyclopediaPage — Las fichas de enciclopedia.html, agrupadas por el invariante que se elija. */

import {Relaxer} from '../core/dynamics/relaxer.js';
import {buildKnot} from '../core/knots/catalog.js';
import {ENCYCLOPEDIA} from '../core/knots/encyclopedia.js';
import {invariantsOf} from '../core/topology/invariants.js';
import {drawThumbnail} from '../render/thumbnail.js';
import {CssClass, EncyclopediaId, findElement, optionsOf, OptionGroup} from './page.js';
import {jonesText, polynomialText} from './polynomial-text.js';
import {STRINGS} from './strings.js';
import {readTheme, watchTheme} from './theme.js';

const TEXT = STRINGS.encyclopedia;
/** Píxeles de lado de cada dibujo: el doble de lo que mide en la página. */
const CARD_SIZE = 208, DETAIL_SIZE = 560;
/** Grosor de la cuerda, respecto del dibujo: más fina que en el panel, porque hay más cruces. */
const LINE = 0.042;
/** Pasos de relajación antes de dibujarlos: redondean el diagrama sin agregarle cruces. */
export const DRAWN_STEPS = 220;

/** @enum {string} — value de las opciones de enciclopedia.html */
export const Kind = Object.freeze({ALL: 'all', KNOTS: 'knots', LINKS: 'links'});

/** @enum {string} — ídem: por qué se clasifica */
export const Grouping = Object.freeze({
    CROSSINGS: 'crossings', COMPONENTS: 'components', DETERMINANT: 'determinant', GENUS: 'genus', BRIDGES: 'bridges',
    COLORINGS: 'colorings', ALTERNATING: 'alternating', MIRROR: 'mirror',
});

/** Por Grouping: el valor de una ficha. Los grupos van de menor a mayor, y los sí antes que los no. */
const VALUE_OF = Object.freeze({
    [Grouping.CROSSINGS]: ({entry}) => entry.crossings,
    [Grouping.COMPONENTS]: ({entry}) => entry.components,
    [Grouping.DETERMINANT]: ({invariants}) => invariants.determinant,
    [Grouping.GENUS]: ({invariants}) => invariants.genus,
    [Grouping.BRIDGES]: ({entry}) => entry.bridges,
    [Grouping.COLORINGS]: ({invariants}) => invariants.colorings,
    [Grouping.ALTERNATING]: ({invariants}) => (invariants.alternating ? 0 : 1),
    [Grouping.MIRROR]: ({invariants}) => (invariants.mirrored ? 0 : 1),
});

/**
 * @typedef {Object} Item
 * @property {import('../core/knots/encyclopedia.js').EncyclopediaEntry} entry
 * @property {import('../core/topology/invariants.js').Invariants} invariants
 * @property {import('../core/knots/knot.js').Knot} knot
 * @property {boolean} ready — ya se relajó, y se puede dibujar
 * @property {HTMLButtonElement} card
 * @property {HTMLCanvasElement} canvas
 */

export class EncyclopediaPage {
    /** @param {Document} document */
    constructor(document) {
        this._document = document;
        this._groups = findElement(document, EncyclopediaId.GROUPS);
        this._grouping = findElement(document, EncyclopediaId.GROUPING);
        this._kinds = optionsOf(document, OptionGroup.ENCYCLOPEDIA_KIND);
        this._dialog = findElement(document, EncyclopediaId.DETAIL);
        /** @type {Item[]} */
        this._items = [];
        /** @type {Item|null} la ficha abierta */
        this._open = null;
    }

    start() {
        this._items = ENCYCLOPEDIA.map((entry) => this._createItem(entry));
        this._strands = readTheme(this._document).strandsCss;
        this._grouping.addEventListener('change', () => this._show());
        for (const option of this._kinds) option.addEventListener('change', () => this._show());
        findElement(this._document, EncyclopediaId.DETAIL_CLOSE).addEventListener('click', () => this._dialog.close());
        // Dentro de la app, esta página sigue abierta detrás del nudo elegido
        findElement(this._document, EncyclopediaId.DETAIL_OPEN).addEventListener('click', () => this._dialog.close());
        this._dialog.addEventListener('close', () => {
            this._open = null;
        });
        watchTheme(this._document, () => this._repaint());
        this._show();
        this._drawNext(this._items.values());
    }

    /**
     * @param {import('../core/knots/encyclopedia.js').EncyclopediaEntry} entry
     * @returns {Item}
     */
    _createItem(entry) {
        const knot = buildKnot(entry), card = this._document.createElement('button');
        const canvas = this._createCanvas(CARD_SIZE), symbol = this._document.createElement('strong');
        const name = this._document.createElement('span');
        card.type = 'button';
        card.className = CssClass.CARD;
        symbol.textContent = entry.symbol;
        name.textContent = TEXT.shortName(entry);
        card.append(canvas, symbol, name);
        const item = {entry, invariants: invariantsOf(knot, entry.crossings), knot, ready: false, card, canvas};
        card.addEventListener('click', () => this._showDetail(item));
        return item;
    }

    /** @param {number} size — píxeles de lado */
    _createCanvas(size) {
        const canvas = this._document.createElement('canvas');
        canvas.width = canvas.height = size;
        canvas.setAttribute('aria-hidden', 'true');
        return canvas;
    }

    /**
     * Relaja y dibuja uno por cuadro, para que la página responda mientras tanto.
     * @param {Iterator<Item>} items — los que faltan
     */
    _drawNext(items) {
        const {done, value: item} = items.next();
        if (done) return;
        this._prepare(item);
        requestAnimationFrame(() => this._drawNext(items));
    }

    /** Lo relaja, si todavía no le tocó, y lo dibuja. @param {Item} item */
    _prepare(item) {
        if (!item.ready) {
            const relaxer = new Relaxer(item.knot);
            for (let k = 0; k < DRAWN_STEPS; k++) relaxer.step();
            item.ready = true;
        }
        this._paint(item);
    }

    /** @param {Item} item */
    _paint(item) {
        if (!item.ready) return;
        drawThumbnail(item.canvas, item.knot, this._strands, {line: LINE});
        if (item === this._open) {
            const canvas = findElement(this._document, EncyclopediaId.DETAIL_DRAWING);
            drawThumbnail(canvas, item.knot, this._strands, {line: LINE});
        }
    }

    _repaint() {
        this._strands = readTheme(this._document).strandsCss;
        for (const item of this._items) this._paint(item);
    }

    /** Arma los grupos con las fichas que correspondan. */
    _show() {
        const grouping = this._grouping.value, kind = this._kinds.find((option) => option.checked).value;
        const shown = this._items.filter(({entry}) => (
            kind === Kind.ALL || (entry.components > 1) === (kind === Kind.LINKS)));
        const groups = Map.groupBy(shown, VALUE_OF[grouping]);
        findElement(this._document, EncyclopediaId.EXPLANATION).textContent = TEXT.explanations[grouping];
        this._groups.replaceChildren(...[...groups.keys()].sort((a, b) => a - b).map((value) => {
            const section = this._document.createElement('section'), title = this._document.createElement('h2');
            const count = this._document.createElement('small'), grid = this._document.createElement('div');
            const items = groups.get(value);
            count.textContent = TEXT.count(items);
            title.append(TEXT.groups[grouping](value), ' ', count);
            grid.className = CssClass.CARDS;
            grid.append(...items.map(({card}) => card));
            section.append(title, grid);
            return section;
        }));
    }

    /** @param {Item} item */
    _showDetail(item) {
        const {entry, invariants} = item;
        this._open = item;
        findElement(this._document, EncyclopediaId.DETAIL_TITLE).textContent = TEXT.title(entry);
        const drawing = findElement(this._document, EncyclopediaId.DETAIL_DRAWING);
        drawing.width = drawing.height = DETAIL_SIZE;
        const rows = TEXT.details({
            entry, invariants, alexander: polynomialText(invariants.alexander), jones: jonesText(invariants.jones),
        });
        findElement(this._document, EncyclopediaId.DETAIL_DATA).replaceChildren(...rows.flatMap(([term, value]) => {
            const dt = this._document.createElement('dt'), dd = this._document.createElement('dd');
            dt.textContent = term;
            dd.textContent = value;
            return [dt, dd];
        }));
        findElement(this._document, EncyclopediaId.DETAIL_OPEN).href = `index.html#${entry.id}`;
        this._prepare(item);
        this._dialog.showModal();
    }
}
