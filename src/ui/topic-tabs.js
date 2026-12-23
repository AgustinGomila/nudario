/** TopicTabs — Los temas de la barra superior: el elegido decide qué opciones muestra el panel. */

/** Teclas que pasan a otro tema, y cuántos lugares se mueve cada una. */
const STEPS = Object.freeze({ArrowRight: 1, ArrowLeft: -1});

export class TopicTabs {
    /** @param {HTMLElement} bar — con un botón `role="tab"` por tema, que nombra a su panel en `aria-controls` */
    constructor(bar) {
        /** @type {HTMLButtonElement[]} */
        this._tabs = [...bar.querySelectorAll('[role="tab"]')];
        for (const tab of this._tabs) tab.addEventListener('click', () => this._select(tab));
        bar.addEventListener('keydown', (e) => this._onKey(e));
        this._select(this._tabs.find((tab) => tab.ariaSelected === 'true') ?? this._tabs[0]);
    }

    /** @param {HTMLButtonElement} chosen */
    _select(chosen) {
        for (const tab of this._tabs) {
            const selected = tab === chosen;
            tab.ariaSelected = String(selected);
            // Con Tab se entra a la barra una sola vez; adentro se pasa de uno a otro con las flechas
            tab.tabIndex = selected ? 0 : -1;
            const panel = tab.ownerDocument.getElementById(tab.getAttribute('aria-controls'));
            panel.hidden = !selected;
            // Cada tema empieza desde arriba
            if (selected) panel.parentElement.scrollTop = 0;
        }
        chosen.scrollIntoView({block: 'nearest', inline: 'nearest'});
    }

    /** @param {KeyboardEvent} e */
    _onKey(e) {
        const current = this._tabs.indexOf(e.target), step = STEPS[e.key];
        if (current < 0 || !step) return;
        e.preventDefault();
        const next = this._tabs.at((current + step) % this._tabs.length);
        this._select(next);
        next.focus();
    }
}
