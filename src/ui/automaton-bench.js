/** AutomatonBench — El autómata de un diagrama: se cambian los números y se lo ve buscar el equilibrio. */

import {buildKnot, catalogEntry} from '../core/knots/catalog.js';
import {alexanderPolynomial, polynomialAt} from '../core/topology/alexander.js';
import {alexanderSteps} from '../core/topology/alexander-steps.js';
import {COLORS} from '../core/topology/coloring.js';
import {arcRelations} from '../core/topology/diagram.js';
import {COLORING_T, KnotAutomaton} from '../core/topology/knot-automaton.js';
import {crossingName, DiagramSvg, outlineGap} from './diagram-svg.js';
import {CssClass, findElement, OptionGroup, optionsOf, TheoryId} from './page.js';
import {STRINGS} from './strings.js';

/** @enum {string} — la regla: la de los coloreos, con t = −1, o la de Alexander con el t de `ALEXANDER_T` */
export const RuleChoice = Object.freeze({COLORING: 'coloring', ALEXANDER: 'alexander'});
/** @enum {string} — los N que se pueden elegir: |Δ(t)|, que siempre da otros equilibrios, o uno para comparar */
export const ModulusChoice = Object.freeze({NATURAL: 'natural', COMPARED: 'compared'});
/** Por nudo, un t con |Δ(t)| chico. */
export const ALEXANDER_T = Object.freeze({
    cinquefoil: 2, trefoil: -2, figureEight: -2, sixThree: 2, tangledCircle: 2,
});
/** El N de la regla de Alexander cuando Δ(t) es 1: con 3, t = 2 sería igual que −1. */
const MODULUS_WITHOUT_OTHERS = 5;

/**
 * Los N que se ofrecen, por ModulusChoice; null, ninguno.
 * @param {number[]} polynomial — el de Alexander del nudo
 * @param {number} t
 * @returns {Object<string, number|null>}
 */
export function moduliOf(polynomial, t) {
    const natural = Math.abs(polynomialAt(polynomial, t));
    if (t !== COLORING_T) {
        // Sin otro N para comparar: el trébol, con t = −2 y N = 5, puede no equilibrarse nunca
        return natural === 1 ? {[ModulusChoice.NATURAL]: null, [ModulusChoice.COMPARED]: MODULUS_WITHOUT_OTHERS}
            : {[ModulusChoice.NATURAL]: natural, [ModulusChoice.COMPARED]: null};
    }
    // Con 1 no hay nada que contar, y con 3 es la otra opción
    const repeated = natural === 1 || natural === COLORS;
    return {[ModulusChoice.NATURAL]: repeated ? null : natural, [ModulusChoice.COMPARED]: COLORS};
}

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
        this._rules = this._listen(document, OptionGroup.AUTOMATON_RULE, () => this._offerModuli());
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

    /** Dibuja el nudo elegido, y ofrece sus t. */
    _load() {
        const id = chosen(this._knots), knot = buildKnot(catalogEntry(id));
        const steps = alexanderSteps(knot, outlineGap(knot));
        this._relations = arcRelations(knot, steps.crossings);
        this._diagram.draw(knot, steps);
        this._polynomial = alexanderPolynomial(knot);
        this._tOf = {[RuleChoice.COLORING]: COLORING_T, [RuleChoice.ALEXANDER]: ALEXANDER_T[id]};
        for (const option of this._rules) {
            option.nextElementSibling.textContent = STRINGS.theory.automaton.t(this._tOf[option.value]);
        }
        this._offerModuli();
    }

    /** Ofrece los N que sirven para el nudo y la regla elegidos. */
    _offerModuli() {
        this._modulusOf = moduliOf(this._polynomial, this._tOf[chosen(this._rules)]);
        for (const option of this._moduli) {
            const modulus = this._modulusOf[option.value];
            option.parentElement.hidden = modulus === null;
            if (modulus !== null) option.nextElementSibling.textContent = STRINGS.theory.automaton.modulus(modulus);
        }
        this._moduli.find((option) => !option.parentElement.hidden).checked = true;
        this._restart();
    }

    _restart() {
        this._pause();
        this._automaton = new KnotAutomaton(this._relations, {
            modulus: this._modulusOf[chosen(this._moduli)], order: chosen(this._orders),
            t: this._tOf[chosen(this._rules)],
        });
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
