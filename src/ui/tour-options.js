/**
 * TourOptions — Las opciones que cambia un recorrido: las pone sin que cuenten como elegidas a mano, y al terminar las
 * vuelve a como estaban.
 */

import {LAYERS} from './active-layers.js';
import {ElementId, findElement, OptionGroup, optionsOf} from './page.js';
import {DEFAULT_VIEW} from './view-options.js';

/** Los que cambian cómo se acomoda el nudo: un recorrido que no los elige los necesita en su valor inicial. */
const TOUR_NUMBERS = Object.freeze([
    [ElementId.REPULSION_STRENGTH, 'repulsionStrength'], [ElementId.INERTIA, 'inertia'],
    [ElementId.WAVE_AMPLITUDE, 'waveAmplitude'], [ElementId.WAVE_LENGTH, 'waveLength'],
    [ElementId.WAVE_PERIOD, 'wavePeriod'], [ElementId.WAVE_PULSES, 'wavePulses'],
]);
/** Son del nudo que se está viendo: al terminar un recorrido se apagan, aunque antes estuvieran prendidas en otro. */
const KNOT_CHECKS = Object.freeze([ElementId.FOUR, ElementId.UNTANGLE, ElementId.RIDE]);

export class TourOptions {
    /**
     * @param {Document} document
     * @param {import('./control-panel.js').PanelSession} session
     */
    constructor(document, session) {
        this._document = document;
        this._session = session;
        this._arranging = false;
        /**
         * Lo que cambió el recorrido, con lo que hay que hacer para que vuelva a como estaba. Por control: su id, o el
         * grupo de opciones.
         * @type {Map<string, () => void>}
         */
        this._undo = new Map();
    }

    /** Un control está cambiando por el recorrido, y no por quien usa la página: no se guarda. */
    get arranging() {
        return this._arranging;
    }

    /**
     * Apaga todo lo que marca o cambia el nudo, y vuelve al tubo con un color por cuerda.
     * @param {readonly string[]} except — casillas que quedan como están
     */
    clearLayers(except) {
        for (const id of LAYERS) if (!except.includes(id)) this._check(id, false);
        this._choose(OptionGroup.ROPE_SHAPE, DEFAULT_VIEW.shape);
        this._choose(OptionGroup.ROPE_COLORING, DEFAULT_VIEW.coloring);
    }

    /**
     * Deja las opciones como las pide un paso.
     * @param {import('./tours.js').TourStep} step
     */
    arrange({layers, repulsion, relaxing, numbers}) {
        for (const id of [ElementId.WALLS, ElementId.FOUR_PLAY, ...layers]) this._check(id, true);
        for (const [id, option] of TOUR_NUMBERS) this._setNumber(id, numbers[id] ?? DEFAULT_VIEW[option]);
        // Lo que se cuenta es cambiar cruces; unir hebras se elige a mano
        this._choose(OptionGroup.CROSSING_ACTION, DEFAULT_VIEW.crossingAction);
        const {repulsion: chosen, relaxing: wasRelaxing} = this._session;
        if (chosen !== repulsion) this._undoLater(OptionGroup.REPULSION, () => this._setRepulsion(chosen));
        this._setRepulsion(repulsion);
        if (wasRelaxing !== relaxing) {
            this._undoLater(ElementId.RELAX_TOGGLE, () => {
                this._session.relaxing = wasRelaxing;
            });
            this._session.relaxing = relaxing;
        }
    }

    /**
     * Elegido a mano, un control ya no vuelve al terminar el recorrido.
     * @param {string} control — su id, o el grupo de opciones
     */
    keep(control) {
        if (!this._arranging) this._undo.delete(control);
    }

    /** Vuelve a como estaba lo que cambió el recorrido. Lo que se tocó a mano queda como se lo dejó. */
    restore() {
        const undo = [...this._undo.values()];
        this._undo.clear();
        for (const back of undo) back();
        // Volver atrás no es otro cambio del recorrido
        this._undo.clear();
    }

    /**
     * Anota cómo deshacer un cambio del recorrido. Vale el primero: los demás pasos parten de algo ya cambiado.
     * @param {string} control
     * @param {() => void} back
     */
    _undoLater(control, back) {
        if (!this._undo.has(control)) this._undo.set(control, back);
    }

    /** @param {string} repulsion — Repulsion */
    _setRepulsion(repulsion) {
        if (this._session.repulsion !== repulsion) this._session.repulsion = repulsion;
        for (const option of optionsOf(this._document, OptionGroup.REPULSION)) {
            option.checked = option.value === repulsion;
        }
    }

    /**
     * Elige una opción de un grupo como si se la tocara, pero sin guardarla.
     * @param {string} group — OptionGroup
     * @param {string} value
     */
    _choose(group, value) {
        const options = [...optionsOf(this._document, group)], before = options.find(({checked}) => checked).value;
        if (before === value) return;
        this._undoLater(group, () => this._choose(group, before));
        const chosen = options.find((option) => option.value === value);
        chosen.checked = true;
        this._change(chosen, 'change');
    }

    /**
     * Cambia una casilla como si se la tocara, pero sin guardarla; también si está apagada, que se actualiza recién en
     * el próximo cuadro.
     * @param {string} id
     * @param {boolean} on
     */
    _check(id, on) {
        const input = findElement(this._document, id);
        if (input.checked === on) return;
        const before = !on && !KNOT_CHECKS.includes(id);
        this._undoLater(id, () => this._check(id, before));
        input.checked = on;
        this._change(input, 'change');
    }

    /**
     * Ídem, un control deslizante.
     * @param {string} id
     * @param {number} value
     */
    _setNumber(id, value) {
        const input = findElement(this._document, id), before = input.valueAsNumber;
        if (before === value) return;
        this._undoLater(id, () => this._setNumber(id, before));
        input.value = String(value);
        this._change(input, 'input');
    }

    /**
     * Avisa que cambió un control, sin que cuente como elegido a mano.
     * @param {HTMLElement} input
     * @param {string} event — el del navegador
     */
    _change(input, event) {
        this._arranging = true;
        input.dispatchEvent(new Event(event));
        this._arranging = false;
    }
}
