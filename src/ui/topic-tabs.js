/**
 * TopicTabs — Los temas de la barra: el elegido decide qué opciones muestra el panel.
 *
 * En el celular el panel es una hoja debajo del nudo, y se puede esconder: con su manija, o tocando el tema abierto.
 */

import {CssClass} from './page.js';

/** Teclas que pasan a otro tema, y cuántos lugares se mueve cada una. */
const STEPS = Object.freeze({ArrowRight: 1, ArrowLeft: -1});

export class TopicTabs {
    /**
     * @param {HTMLElement} bar — con un botón `role="tab"` por tema, que nombra a su sección en `aria-controls`
     * @param {HTMLElement} panel — contiene las secciones
     * @param {HTMLElement} hide — el botón que lo esconde
     */
    constructor(bar, panel, hide) {
        this._panel = panel;
        hide.addEventListener('click', () => this.collapse(true));
        /** @type {HTMLButtonElement[]} */
        this._tabs = [...bar.querySelectorAll('[role="tab"]')];
        for (const tab of this._tabs) {
            tab.addEventListener('click', () => {
                this.collapse(tab.ariaSelected === 'true' && !this.isCollapsed);
                this._select(tab);
            });
        }
        bar.addEventListener('keydown', (e) => this._onKey(e));
        this._select(this._tabs.find((tab) => tab.ariaSelected === 'true') ?? this._tabs[0]);
    }

    /** @param {string} topic — Topic */
    show(topic) {
        this._select(this._tabs.find((tab) => tab.getAttribute('aria-controls') === topic));
    }

    /** @param {HTMLButtonElement} chosen */
    _select(chosen) {
        for (const tab of this._tabs) {
            const selected = tab === chosen;
            tab.ariaSelected = String(selected);
            // Con Tab se entra a la barra una sola vez; adentro se pasa de uno a otro con las flechas
            tab.tabIndex = selected ? 0 : -1;
            const section = tab.ownerDocument.getElementById(tab.getAttribute('aria-controls'));
            // Cada tema empieza desde arriba
            if (selected && section.hidden) this._panel.scrollTop = 0;
            section.hidden = !selected;
        }
        chosen.scrollIntoView({block: 'nearest', inline: 'nearest'});
    }

    /** Solo se nota en el celular: con lugar de sobra, el panel está siempre. @param {boolean} on */
    collapse(on) {
        this._panel.classList.toggle(CssClass.COLLAPSED, on);
    }

    get isCollapsed() {
        return this._panel.classList.contains(CssClass.COLLAPSED);
    }

    /** @param {KeyboardEvent} e */
    _onKey(e) {
        const current = this._tabs.indexOf(e.target), step = STEPS[e.key];
        if (current < 0 || !step) return;
        e.preventDefault();
        const next = this._tabs.at((current + step) % this._tabs.length);
        this.collapse(false);
        this._select(next);
        next.focus();
    }
}
