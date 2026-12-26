/** AutomatonBench — El autómata de un diagrama: se cambian los números y se lo ve buscar el equilibrio. */

import {buildKnot, catalogEntry} from '../core/knots/catalog.js';
import {alexanderPolynomial, knotDeterminant} from '../core/topology/alexander.js';
import {alexanderSteps} from '../core/topology/alexander-steps.js';
import {COLORS} from '../core/topology/coloring.js';
import {arcRelations} from '../core/topology/diagram.js';
import {KnotAutomaton} from '../core/topology/knot-automaton.js';
import {crossingName, DiagramSvg, outlineGap} from './diagram-svg.js';
import {CssClass, findElement, OptionGroup, optionsOf, TheoryId} from './page.js';
import {STRINGS} from './strings.js';

/** @enum {string} — los N que se pueden elegir */
export const ModulusChoice = Object.freeze({DETERMINANT: 'determinant', THREE: 'three'});
/** Entre un paso y el siguiente, cuando corre solo. */
const STEP_MS = 280;

/**
 * Con qué empieza: todos en 0, menos el último arco, que vale 1.
 * @param {number} arcCount
 */
export const startingValues = (arcCount) => new Array(arcCount).fill(0).with(-1, 1);

export class AutomatonBench {
    /** @param {Document} document — con los elementos de theory.html */
    constructor(document) {
        const svg = findElement(document, TheoryId.AUTOMATON);
        svg.classList.add(CssClass.PAINTABLE);
        this._result = findElement(document, TheoryId.AUTOMATON_RESULT);
        this._stepButton = findElement(document, TheoryId.AUTOMATON_STEP);
        this._runButton = findElement(document, TheoryId.AUTOMATON_RUN);
        this._diagram = new DiagramSvg(svg, (arc) => this._increase(arc));
        /** El paso que viene, si está corriendo solo. */
        this._timer = null;
        this._stepButton.addEventListener('click', () => {
            this._pause();
            this._step();
        });
        this._runButton.addEventListener('click', () => (this._timer === null ? this._run() : this._pause()));
        findElement(document, TheoryId.AUTOMATON_SCRAMBLE).addEventListener('click', () => {
            this._pause();
            this._automaton.scramble();
            this._show(null);
        });
        findElement(document, TheoryId.AUTOMATON_RESTART).addEventListener('click', () => this._restart());

        this._knots = this._listen(document, OptionGroup.AUTOMATON_KNOT, () => this._load());
        this._moduli = this._listen(document, OptionGroup.AUTOMATON_MODULUS, () => this._restart());
        this._orders = this._listen(document, OptionGroup.AUTOMATON_ORDER, () => this._restart());
        this._load();
    }

    /**
     * Las opciones de un grupo, con la primera elegida.
     * @param {Document} document
     * @param {string} group — OptionGroup
     * @param {() => void} onChange
     */
    _listen(document, group, onChange) {
        const options = optionsOf(document, group);
        for (const option of options) option.addEventListener('change', onChange);
        options[0].checked = true;
        return options;
    }

    /** Dibuja el nudo elegido, y ofrece los N que le sirven. */
    _load() {
        const knot = buildKnot(catalogEntry(chosen(this._knots))), steps = alexanderSteps(knot, outlineGap(knot));
        this._relations = arcRelations(knot, steps.crossings);
        this._diagram.draw(knot, steps);
        const determinant = knotDeterminant(alexanderPolynomial(knot));
        this._modulusOf = {[ModulusChoice.DETERMINANT]: determinant, [ModulusChoice.THREE]: COLORS};
        for (const option of this._moduli) {
            const modulus = this._modulusOf[option.value], label = option.parentElement;
            label.lastElementChild.textContent = STRINGS.theory.automaton.modulus(modulus);
            // Con determinante 1 no hay nada que contar, y con 3 es la otra opción
            label.hidden = option.value === ModulusChoice.DETERMINANT && (modulus === 1 || modulus === COLORS);
        }
        this._moduli.find((option) => !option.parentElement.hidden).checked = true;
        this._restart();
    }

    _restart() {
        this._pause();
        this._automaton = new KnotAutomaton(this._relations, this._modulusOf[chosen(this._moduli)],
            chosen(this._orders));
        this._automaton.restart(startingValues(this._relations.arcCount));
        this._show(null);
    }

    /** @param {number} arc — su número pasa al siguiente */
    _increase(arc) {
        this._pause();
        const {values, modulus} = this._automaton;
        this._automaton.restart(values.with(arc, (values[arc] + 1) % modulus));
        this._show(null);
    }

    _step() {
        this._show(this._automaton.step());
    }

    /** Un paso ahora, y los demás de a uno hasta que no quede nada nuevo por ver. */
    _run() {
        this._step();
        if (this._automaton.finished) this._pause();
        else this._setTimer(setTimeout(() => this._run(), STEP_MS));
    }

    _pause() {
        clearTimeout(this._timer);
        this._setTimer(null);
    }

    /** @param {ReturnType<typeof setTimeout>|null} timer */
    _setTimer(timer) {
        const {run, pause} = STRINGS.theory.automaton;
        this._timer = timer;
        this._runButton.textContent = timer === null ? run : pause;
        // Mientras corre no se lee cada paso en voz alta: solo cómo termina
        this._result.ariaLive = timer === null ? 'polite' : 'off';
    }

    /** @param {number|null} crossing — el que se acaba de corregir */
    _show(crossing) {
        const {values, modulus, broken, balanced, singleValue, steps, period} = this._automaton;
        this._diagram.showValues(values, modulus, broken);
        this._stepButton.disabled = this._runButton.disabled = balanced;
        this._result.textContent = STRINGS.theory.automaton.state({
            steps, crossing: crossing === null ? null : crossingName(crossing),
            broken: broken.filter(Boolean).length, singleValue, period,
        });
    }
}

/**
 * El valor de la opción elegida.
 * @param {HTMLInputElement[]} options
 */
function chosen(options) {
    return options.find((option) => option.checked).value;
}
