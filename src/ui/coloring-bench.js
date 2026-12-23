/** ColoringBench — Un diagrama para colorear a mano con tres colores, que controla la regla en cada cruce. */

import {buildKnot, catalogEntry} from '../core/knots/catalog.js';
import {alexanderSteps} from '../core/topology/alexander-steps.js';
import {COLORS, threeColorings, usesOneColor} from '../core/topology/coloring.js';
import {DiagramSvg, outlineGap} from './diagram-svg.js';
import {CssClass, findElement, optionsOf, OptionGroup, TheoryId} from './page.js';
import {STRINGS} from './strings.js';

export class ColoringBench {
    /** @param {Document} document — con los elementos de teoria.html */
    constructor(document) {
        const svg = findElement(document, TheoryId.COLORING);
        svg.classList.add(CssClass.PAINTABLE);
        this._result = findElement(document, TheoryId.COLORING_RESULT);
        this._solve = findElement(document, TheoryId.COLORING_SOLVE);
        this._diagram = new DiagramSvg(svg, (arc) => this._next(arc));
        this._solve.addEventListener('click', () => this._show(this._solution));
        findElement(document, TheoryId.COLORING_CLEAR).addEventListener('click', () => this._clear());
        const options = optionsOf(document, OptionGroup.THEORY_KNOT);
        for (const option of options) option.addEventListener('change', () => this._load(option.value));
        options[0].checked = true;
        this._load(options[0].value);
    }

    /** @param {string} id — del catálogo */
    _load(id) {
        const knot = buildKnot(catalogEntry(id)), steps = alexanderSteps(knot, outlineGap(knot));
        this._relations = steps.relations;
        this._solution = threeColorings(knot, steps.crossings).find((coloring) => !usesOneColor(coloring)) ?? null;
        this._diagram.draw(knot, steps);
        this._arcCount = steps.arcs.length;
        this._solve.disabled = this._solution === null;
        this._clear();
    }

    _clear() {
        this._show(new Array(this._arcCount).fill(null));
    }

    /** @param {number} arc — pasa al color siguiente */
    _next(arc) {
        const color = this._colors[arc];
        this._show(this._colors.with(arc, color === null ? 0 : (color + 1) % COLORS));
    }

    /** @param {(number|null)[]} colors — por arco; null: sin pintar */
    _show(colors) {
        this._colors = colors;
        const wrong = this._relations.map((relation) => breaksRule(Object.values(relation).map((arc) => colors[arc])));
        this._diagram.paint(colors, wrong);
        this._result.textContent = STRINGS.theory.coloring({
            missing: colors.filter((color) => color === null).length, wrong: wrong.filter(Boolean).length,
            single: usesOneColor(colors), solvable: this._solution !== null,
        });
    }
}

/**
 * Los tres arcos de un cruce están pintados, y con dos colores justos.
 * @param {(number|null)[]} colors
 */
function breaksRule(colors) {
    return !colors.includes(null) && new Set(colors).size === 2;
}
