/**
 * AlexanderDialog — El polinomio de Alexander paso a paso, sobre un diagrama quieto.
 *
 * Etapas: numerar los arcos, una ecuación por cruce, la matriz, su determinante y la comprobación
 * desde otros lados. La de los cruces tiene un paso por cada uno.
 */

import {axisVector} from '../core/geometry/rotation.js';
import {knotDeterminant} from '../core/topology/alexander.js';
import {alexanderSteps, ArcRole} from '../core/topology/alexander-steps.js';
import {AXES} from '../render/projection-room.js';
import {DiagramSvg, outlineGap} from './diagram-svg.js';
import {CssClass, ElementId, findElement, optionsOf, OptionGroup, roleClass} from './page.js';
import {polynomialText} from './polynomial-text.js';
import {STRINGS} from './strings.js';

const TEXT = STRINGS.alexander;
const ROLES = Object.freeze(Object.values(ArcRole));
/** Para nombrar los cruces. */
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** @enum {string} — value de las opciones de index.html */
export const Stage = Object.freeze({
    ARCS: 'arcs', CROSSINGS: 'crossings', MATRIX: 'matrix', DETERMINANT: 'determinant', CHECK: 'check',
});

/**
 * A, B… Z, A1, B1…
 * @param {number} k — número del cruce, desde 0
 */
const crossingName = (k) => LETTERS[k % LETTERS.length] + (k < LETTERS.length ? '' : Math.floor(k / LETTERS.length));

export class AlexanderDialog {
    /** @param {Document} document */
    constructor(document) {
        this._document = document;
        this._dialog = findElement(document, ElementId.ALEXANDER);
        this._body = findElement(document, ElementId.ALEXANDER_BODY);
        this._diagram = new DiagramSvg(findElement(document, ElementId.ALEXANDER_DIAGRAM));
        this._previous = findElement(document, ElementId.ALEXANDER_PREVIOUS);
        this._next = findElement(document, ElementId.ALEXANDER_NEXT);
        this._stages = optionsOf(this._dialog, OptionGroup.ALEXANDER_STAGE);
        /** @type {{stage: string, crossing: number|null}[]} */
        this._sequence = [];
        this._current = 0;

        this._previous.addEventListener('click', () => this._go(this._current - 1));
        this._next.addEventListener('click', () => this._go(this._current + 1));
        findElement(document, ElementId.ALEXANDER_CLOSE).addEventListener('click', () => this._dialog.close());
        for (const option of this._stages) {
            option.addEventListener('change', () => this._go(this._sequence.findIndex((s) => s.stage === option.value)));
        }
    }

    /**
     * Abre la explicación del nudo tal como está. Trabaja sobre una copia: el de la escena sigue moviéndose.
     * @param {import('../core/knots/knot.js').Knot} knot
     * @param {string} name
     */
    show(knot, name) {
        this._knot = knot.clone();
        this._gap = outlineGap(this._knot);
        this._steps = alexanderSteps(this._knot, this._gap);
        const {relations} = this._steps;
        this._sequence = [
            {stage: Stage.ARCS, crossing: null},
            ...(relations.length ? relations.map((_, crossing) => ({stage: Stage.CROSSINGS, crossing}))
                : [{stage: Stage.CROSSINGS, crossing: null}]),
            ...[Stage.MATRIX, Stage.DETERMINANT, Stage.CHECK].map((stage) => ({stage, crossing: null})),
        ];
        findElement(this._document, ElementId.ALEXANDER_NAME).textContent = name;
        this._diagram.draw(this._knot, this._steps, crossingName);
        this._go(0);
        this._dialog.showModal();
    }

    /**
     * Muestra un paso de la explicación.
     * @param {number} index — en `_sequence`; si se pasa, queda en la punta
     */
    _go(index) {
        this._current = Math.max(0, Math.min(this._sequence.length - 1, index));
        const {stage, crossing} = this._sequence[this._current];
        for (const option of this._stages) option.checked = option.value === stage;
        this._previous.disabled = this._current === 0;
        this._next.disabled = this._current === this._sequence.length - 1;
        this._diagram.focus(crossing, crossing === null ? null : this._steps.relations[crossing]);
        this._body.replaceChildren(...{
            [Stage.ARCS]: () => this._arcs(),
            [Stage.CROSSINGS]: () => this._crossing(crossing),
            [Stage.MATRIX]: () => this._matrixStage(),
            [Stage.DETERMINANT]: () => this._determinant(),
            [Stage.CHECK]: () => this._check(),
        }[stage]());
        this._body.scrollTop = 0;
        this._body.querySelector(`tr.${CssClass.CURRENT}`)?.scrollIntoView({block: 'nearest'});
    }

    // ─── Etapas ───────────────────────────────────────────────────────────

    _arcs() {
        const {arcs, crossings} = this._steps;
        return [
            this._paragraph(TEXT.arcs(arcs.length, crossings.length)),
            this._paragraph(TEXT.unknowns),
            ...(crossings.length > TEXT.manyCrossings.from ? [this._paragraph(TEXT.manyCrossings.text, CssClass.HINT)] : []),
        ];
    }

    /**
     * La ecuación de un cruce, y la matriz hasta él.
     * @param {number|null} crossing — null: el diagrama no tiene
     */
    _crossing(crossing) {
        if (crossing === null) return [this._paragraph(TEXT.noCrossings)];
        const relation = this._steps.relations[crossing], repeated = new Set(ROLES.map((r) => relation[r])).size < 3;
        const equation = this._create('p', CssClass.EQUATION);
        const term = (role, text) => {
            const part = this._create('span', roleClass(role));
            part.textContent = text + TEXT.unknown(relation[role] + 1);
            return part;
        };
        const terms = ROLES.flatMap((role) => {
            const {join, factor} = TEXT.equation[role];
            return [join, term(role, factor)];
        });
        equation.append(`${crossingName(crossing)}: `, ...terms, TEXT.equation.end);
        return [
            this._paragraph(TEXT.rule), equation,
            ...(repeated ? [this._paragraph(TEXT.repeated, CssClass.HINT)] : []),
            this._matrix({rows: crossing + 1, current: crossing}),
        ];
    }

    _matrixStage() {
        if (this._steps.crossings.length === 0) return [this._paragraph(TEXT.noCrossings)];
        return [this._paragraph(TEXT.matrix), this._matrix({struck: true}), this._paragraph(TEXT.struck, CssClass.HINT)];
    }

    _determinant() {
        const {determinant, polynomial, crossings} = this._steps;
        return [
            this._paragraph(crossings.length > 1 ? TEXT.determinant(crossings.length - 1) : TEXT.emptyDeterminant),
            this._paragraph(polynomialText(determinant), CssClass.RESULT),
            this._paragraph(polynomial.length ? TEXT.factor : TEXT.zero),
            ...(polynomial.length ? [this._paragraph(`Δ(t) = ${polynomialText(polynomial)}`, CssClass.RESULT)] : []),
        ];
    }

    _check() {
        const rows = AXES.map((axis, k) => {
            const {crossings, determinant, polynomial} = alexanderSteps(this._knot, this._gap, axisVector(k));
            return [axis, crossings.length, polynomialText(determinant), polynomialText(polynomial)].map(String);
        });
        const table = this._create('table', CssClass.VIEWS), head = table.createTHead().insertRow();
        for (const title of TEXT.viewColumns) head.append(this._cell('th', title));
        const body = table.createTBody();
        for (const row of rows) body.insertRow().append(...row.map((text) => this._cell('td', text)));
        const wrap = this._create('div', CssClass.SCROLL);
        wrap.append(table);
        return [
            this._paragraph(TEXT.views), wrap,
            this._paragraph(TEXT.colors(knotDeterminant(this._steps.polynomial))),
            this._paragraph(TEXT.limits, CssClass.HINT),
        ];
    }

    // ─── Piezas ───────────────────────────────────────────────────────────

    /** @param {{rows?: number, current?: number|null, struck?: boolean}} options — filas a mostrar, la actual, tachar */
    _matrix({rows = Infinity, current = null, struck = false}) {
        const {matrix, relations} = this._steps, last = matrix.length - 1, lastArc = matrix[0].length - 1;
        const table = this._create('table', CssClass.MATRIX), head = table.createTHead().insertRow();
        head.append(this._cell('th', ''), ...matrix[0].map((_, arc) => this._cell('th', String(arc + 1))));
        const body = table.createTBody();
        matrix.slice(0, rows).forEach((entries, k) => {
            const row = body.insertRow();
            row.className = k === current ? CssClass.CURRENT : '';
            row.append(this._cell('th', crossingName(k)), ...entries.map((entry, arc) => {
                const cell = this._cell('td', entry.some((v) => v !== 0) ? polynomialText(entry) : TEXT.emptyCell);
                const role = k === current && ROLES.find((name) => relations[k][name] === arc);
                if (role) cell.className = roleClass(role);
                else if (struck && (k === last || arc === lastArc)) cell.className = CssClass.STRUCK;
                return cell;
            }));
        });
        const wrap = this._create('div', CssClass.SCROLL);
        wrap.append(table);
        return wrap;
    }

    /**
     * @param {string} text
     * @param {string} [className]
     */
    _paragraph(text, className = '') {
        const paragraph = this._create('p', className);
        paragraph.textContent = text;
        return paragraph;
    }

    /**
     * @param {'th'|'td'} name
     * @param {string} text
     */
    _cell(name, text) {
        const cell = this._document.createElement(name);
        cell.textContent = text;
        return cell;
    }

    /**
     * @param {string} name — etiqueta HTML
     * @param {string} [className]
     */
    _create(name, className) {
        const element = this._document.createElement(name);
        if (className) element.className = className;
        return element;
    }
}
