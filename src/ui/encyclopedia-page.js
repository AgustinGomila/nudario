/**
 * EncyclopediaPage — Las fichas de encyclopedia.html: tres categorías, filtros, y grupos por un invariante.
 *
 * Son cientos, así que todo se hace cuando hace falta: las fichas de una categoría, al abrirla; los dibujos, de a poco,
 * primero los que están a la vista; y los invariantes, al filtrar o agrupar por ellos, o antes si ya no queda nada que
 * dibujar.
 */

import {Relaxer} from '../core/dynamics/relaxer.js';
import {buildKnot} from '../core/knots/catalog.js';
import {COMPOSITE_KNOTS} from '../core/knots/composite-knots.js';
import {ENCYCLOPEDIA} from '../core/knots/encyclopedia.js';
import {TORUS_KNOTS} from '../core/knots/torus-knots.js';
import {UNLINKS} from '../core/knots/unlinks.js';
import {COLORS} from '../core/topology/coloring.js';
import {invariantsOf} from '../core/topology/invariants.js';
import {drawThumbnail} from '../render/thumbnail.js';
import {CssClass, EncyclopediaId, findElement, optionsOf, OptionGroup} from './page.js';
import {jonesText, polynomialText} from './polynomial-text.js';
import {STRINGS} from './strings.js';
import {readTheme, watchTheme} from './theme.js';

const TEXT = STRINGS.encyclopedia;
/** Píxeles de lado de cada dibujo: el doble de lo que mide en la página. */
const CARD_SIZE = 144, DETAIL_SIZE = 560;
/** Grosor de la cuerda, respecto del dibujo: más fina que en el panel, porque hay más cruces. */
const LINE = 0.042;
/** Lo mismo por la cantidad de vueltas de un tórico, que con muchas la necesita más fina para que no se junten. */
const LINE_TIMES_TURNS = 1;
/** Pasos de relajación antes de dibujarlos: redondean el diagrama sin agregarle cruces. Con más ya casi no cambia. */
export const DRAWN_STEPS = 40;
/** Tiempo por cuadro para dibujar fichas: la página tiene que responder mientras tanto. */
const DRAWING_MS = 10;
/** Cuánto más allá del borde de la ventana una ficha ya cuenta como a la vista. */
const NEARBY = '300px';

/** @enum {string} — value de las categorías de encyclopedia.html */
export const Kind = Object.freeze({KNOTS: 'knots', LINKS: 'links', TORI: 'tori'});

/** @enum {string} — ídem: por qué se agrupa */
export const Grouping = Object.freeze({
    CROSSINGS: 'crossings', COMPONENTS: 'components', DETERMINANT: 'determinant', GENUS: 'genus', BRIDGES: 'bridges',
    COLORINGS: 'colorings', ALTERNATING: 'alternating', MIRROR: 'mirror', PRIME: 'prime',
});

/** @enum {string} — por qué se filtra, en el orden en que se muestran */
export const Filter = Object.freeze({
    CROSSINGS: 'crossings', COMPONENTS: 'components', PRIME: 'prime', ALTERNATING: 'alternating',
    TRICOLOR: 'tricolor', MIRROR: 'mirror', BRIDGES: 'bridges',
});

/** Los de sí o no: 0 es sí, para que en los grupos vaya primero. */
const YES_NO = Object.freeze([0, 1]);

/** @enum {number} — valor de una ficha en PRIME, en el orden en que se muestran. El círculo no es ni uno ni otro. */
export const Primality = Object.freeze({PRIME: 0, COMPOSITE: 1, NEITHER: 2});

/** Por Grouping o Filter: el valor de una ficha. Los grupos van de menor a mayor. */
const VALUE_OF = Object.freeze({
    [Grouping.CROSSINGS]: ({entry}) => entry.crossings,
    [Grouping.COMPONENTS]: ({entry}) => entry.components,
    [Grouping.DETERMINANT]: ({invariants}) => invariants.determinant,
    [Grouping.GENUS]: ({invariants}) => invariants.genus,
    [Grouping.BRIDGES]: ({entry}) => entry.bridges,
    [Grouping.COLORINGS]: ({invariants}) => invariants.colorings,
    [Grouping.ALTERNATING]: ({invariants}) => (invariants.alternating ? 0 : 1),
    [Grouping.MIRROR]: ({invariants}) => (invariants.mirrored ? 0 : 1),
    [Grouping.PRIME]: ({entry: {primes}}) => (
        primes === 0 ? Primality.NEITHER : primes === 1 ? Primality.PRIME : Primality.COMPOSITE),
    [Filter.TRICOLOR]: ({invariants}) => (invariants.colorings > COLORS ? 0 : 1),
});
/**
 * Filtros cuyos valores salen de las fichas de la categoría, sin calcular nada. Los demás son de sí o no. Agrupar por
 * ellos tampoco necesita cálculos.
 */
const LISTED = Object.freeze([Filter.CROSSINGS, Filter.COMPONENTS, Filter.PRIME, Filter.BRIDGES]);

/** @typedef {import('../core/knots/encyclopedia.js').EncyclopediaEntry} Entry */

/** Por Kind: lo que hay en cada categoría. @type {Readonly<Record<string, readonly Entry[]>>} */
export const ENTRIES_OF = Object.freeze({
    [Kind.KNOTS]: [...ENCYCLOPEDIA.filter(({components}) => components === 1), ...COMPOSITE_KNOTS],
    [Kind.LINKS]: [...UNLINKS, ...ENCYCLOPEDIA.filter(({components}) => components > 1)],
    [Kind.TORI]: TORUS_KNOTS,
});

/** Una ficha. La curva y los invariantes se calculan la primera vez que se los pide. */
export class Item {
    /** @param {Entry} entry */
    constructor(entry) {
        this.entry = entry;
        /** Ya está redondeado, y se puede dibujar. */
        this.ready = false;
        /** @type {HTMLButtonElement|null} */
        this.card = null;
        /** @type {HTMLCanvasElement|null} */
        this.canvas = null;
    }

    /** Grosor de la cuerda en su dibujo. */
    get line() {
        const {torus} = this.entry;
        return torus ? Math.min(LINE, LINE_TIMES_TURNS / torus[1]) : LINE;
    }

    get knot() {
        this._knot ??= buildKnot(this.entry);
        return this._knot;
    }

    /** Ya se calcularon sus invariantes. */
    get measured() {
        return this._invariants !== undefined;
    }

    get invariants() {
        this.measure();
        return this._invariants;
    }

    /** Calcula los invariantes, si todavía no se los pidió. */
    measure() {
        this._invariants ??= invariantsOf(this.knot, this.entry);
    }

    /** Redondea la curva para dibujarla, si todavía no le tocó. */
    prepare() {
        if (this.ready) return;
        if (!this.entry.round) {
            const relaxer = new Relaxer(this.knot);
            for (let k = 0; k < DRAWN_STEPS; k++) relaxer.step();
        }
        this.ready = true;
    }
}

/**
 * Los que cumplen con todos los filtros.
 * @param {Item[]} items
 * @param {Map<string, number>} chosen — por Filter, el valor pedido
 */
export function filtered(items, chosen) {
    return items.filter((item) => [...chosen].every(([filter, value]) => VALUE_OF[filter](item) === value));
}

export class EncyclopediaPage {
    /** @param {Document} document */
    constructor(document) {
        this._document = document;
        this._groups = findElement(document, EncyclopediaId.GROUPS);
        this._grouping = findElement(document, EncyclopediaId.GROUPING);
        this._count = findElement(document, EncyclopediaId.COUNT);
        this._reset = findElement(document, EncyclopediaId.RESET);
        this._kinds = optionsOf(document, OptionGroup.ENCYCLOPEDIA_KIND);
        this._dialog = findElement(document, EncyclopediaId.DETAIL);
        /** @type {Map<string, Item[]>} por Kind, las categorías que ya se abrieron */
        this._items = new Map();
        /** @type {Item[]} los que se están mostrando, en orden */
        this._shown = [];
        /** Hay un cuadro pedido para seguir dibujando o calculando. */
        this._working = false;
        /** Falta calcular invariantes para mostrar lo que se pidió. */
        this._waiting = false;
        /** @type {Set<Element>} las fichas a la vista */
        this._nearby = new Set();
        /** @type {Item|null} la ficha abierta */
        this._open = null;
    }

    start() {
        this._strands = readTheme(this._document).strandsCss;
        this._observer = new IntersectionObserver((changes) => {
            for (const {target, isIntersecting} of changes) this._nearby[isIntersecting ? 'add' : 'delete'](target);
        }, {rootMargin: NEARBY});
        /** @type {Map<string, HTMLSelectElement>} por Filter */
        this._filters = new Map(Object.values(Filter).map((filter) => [filter, this._createFilter(filter)]));
        this._grouping.addEventListener('change', () => this._show());
        for (const option of this._kinds) option.addEventListener('change', () => this._changeKind());
        this._reset.addEventListener('click', () => {
            for (const select of this._filters.values()) select.value = '';
            this._show();
            // El botón se apaga: el foco no puede quedar en él
            this._filters.values().next().value.focus();
        });
        findElement(this._document, EncyclopediaId.DETAIL_CLOSE).addEventListener('click', () => this._dialog.close());
        // Dentro de la app, esta página sigue abierta detrás del nudo elegido
        findElement(this._document, EncyclopediaId.DETAIL_OPEN).addEventListener('click', () => this._dialog.close());
        this._dialog.addEventListener('close', () => {
            this._open = null;
        });
        watchTheme(this._document, () => this._repaint());
        this._changeKind();
    }

    get _kind() {
        return this._kinds.find((option) => option.checked).value;
    }

    // ─── Fichas ───────────────────────────────────────────────────────────

    /** Las de una categoría. @param {string} kind — Kind */
    _itemsOf(kind) {
        if (!this._items.has(kind)) this._items.set(kind, ENTRIES_OF[kind].map((entry) => this._createItem(entry)));
        return this._items.get(kind);
    }

    /**
     * @param {Entry} entry
     * @returns {Item}
     */
    _createItem(entry) {
        const item = new Item(entry), create = (tag) => this._document.createElement(tag);
        const card = create('button'), canvas = create('canvas'), symbol = create('strong'), name = create('span');
        card.type = 'button';
        card.className = CssClass.CARD;
        canvas.width = canvas.height = CARD_SIZE;
        canvas.setAttribute('aria-hidden', 'true');
        symbol.textContent = entry.symbol;
        name.textContent = TEXT.shortName(entry);
        card.append(canvas, symbol, name);
        card.addEventListener('click', () => this._showDetail(item));
        this._observer.observe(card);
        return Object.assign(item, {card, canvas});
    }

    /** Sigue con lo pendiente, un rato por cuadro. */
    _work() {
        const end = performance.now() + DRAWING_MS;
        for (const task of this._pending()) {
            if (performance.now() > end) {
                requestAnimationFrame(() => this._work());
                return;
            }
            task();
        }
        this._working = false;
        if (this._waiting) this._show();
    }

    /**
     * Lo que falta, en orden: dibujar los que están a la vista, después los demás, y por último calcular sus
     * invariantes. Si se está esperando por ellos, solo eso.
     * @returns {(() => void)[]}
     */
    _pending() {
        const measuring = (items) => items.filter(({measured}) => !measured).map((item) => () => item.measure());
        if (this._waiting) return measuring(this._itemsOf(this._kind));
        const undrawn = Map.groupBy(this._shown.filter(({ready}) => !ready), ({card}) => this._nearby.has(card));
        return [...[...undrawn.get(true) ?? [], ...undrawn.get(false) ?? []].map((item) => () => {
            item.prepare();
            this._paint(item);
        }), ...measuring(this._shown)];
    }

    _startWork() {
        if (this._working) return;
        this._working = true;
        requestAnimationFrame(() => this._work());
    }

    /** @param {Item} item */
    _paint(item) {
        if (!item.ready) return;
        const {line} = item;
        drawThumbnail(item.canvas, item.knot, this._strands, {line});
        if (item === this._open) {
            const canvas = findElement(this._document, EncyclopediaId.DETAIL_DRAWING);
            drawThumbnail(canvas, item.knot, this._strands, {line});
        }
    }

    _repaint() {
        this._strands = readTheme(this._document).strandsCss;
        for (const item of [...this._items.values()].flat()) this._paint(item);
    }

    // ─── Filtros y grupos ─────────────────────────────────────────────────

    /**
     * @param {string} filter — Filter
     * @returns {HTMLSelectElement}
     */
    _createFilter(filter) {
        const label = this._document.createElement('label'), name = this._document.createElement('span');
        const select = this._document.createElement('select');
        name.textContent = TEXT.filters[filter];
        select.autocomplete = 'off';
        select.name = filter;
        select.addEventListener('change', () => this._show());
        label.append(name, select);
        findElement(this._document, EncyclopediaId.FILTERS).append(label);
        return select;
    }

    /** Pasa a la categoría elegida. Los filtros que también sirven en ella se conservan. */
    _changeKind() {
        const items = this._itemsOf(this._kind);
        for (const [filter, select] of this._filters) {
            const values = LISTED.includes(filter)
                ? [...new Set(items.map(VALUE_OF[filter]))].sort((a, b) => a - b) : YES_NO;
            const before = select.value;
            select.replaceChildren(this._createOption('', TEXT.any),
                ...values.map((value) => this._createOption(String(value), TEXT.choices[filter](value))));
            select.value = values.map(String).includes(before) ? before : '';
            // Con un solo valor no hay nada que elegir: los nudos tienen todos una cuerda
            select.parentElement.hidden = values.length < 2;
        }
        this._show();
    }

    /**
     * @param {string} value
     * @param {string} text
     */
    _createOption(value, text) {
        const option = this._document.createElement('option');
        option.value = value;
        option.textContent = text;
        return option;
    }

    /** Arma los grupos con las fichas que correspondan. Si para eso faltan invariantes, cuando estén. */
    _show() {
        const grouping = this._grouping.value, items = this._itemsOf(this._kind);
        const chosen = new Map([...this._filters].filter(([, {value}]) => value !== '')
            .map(([filter, {value}]) => [filter, Number(value)]));
        this._reset.disabled = chosen.size === 0;
        this._waiting = [grouping, ...chosen.keys()].some((name) => !LISTED.includes(name))
            && items.some(({measured}) => !measured);
        if (this._waiting) {
            this._count.textContent = TEXT.measuring;
            this._startWork();
            return;
        }
        const groups = Map.groupBy(filtered(items, chosen), VALUE_OF[grouping]);
        const values = [...groups.keys()].sort((a, b) => a - b);
        this._shown = values.flatMap((value) => groups.get(value));
        this._count.textContent = TEXT.shown(this._shown.length, items.length);
        findElement(this._document, EncyclopediaId.EXPLANATION).textContent = TEXT.explanations[grouping];
        this._groups.replaceChildren(...values.map((value) => {
            const section = this._document.createElement('section'), title = this._document.createElement('h2');
            const count = this._document.createElement('small'), grid = this._document.createElement('div');
            count.textContent = TEXT.count(groups.get(value));
            title.append(TEXT.groups[grouping](value), ' ', count);
            grid.className = CssClass.CARDS;
            grid.append(...groups.get(value).map(({card}) => card));
            section.append(title, grid);
            return section;
        }));
        this._startWork();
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
        item.prepare();
        this._paint(item);
        this._dialog.showModal();
    }
}
