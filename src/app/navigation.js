/**
 * Navigation — La dirección dice qué se ve: `#knot-8-5`, `#encyclopedia` o `#theory/colors`.
 *
 * Abrir la ventana suma un paso al historial, así que «Atrás» la cierra. Elegir otro nudo no: solo cambia la dirección.
 */

import {CATALOG} from '../core/knots/catalog.js';
import {findEntry} from '../core/knots/entries.js';
import {currentHash} from '../ui/old-addresses.js';
import {OverlayPage} from '../ui/page.js';

/**
 * Lo que mueve la dirección.
 * @typedef {Object} NavigationTarget
 * @property {() => string|null} currentId — del nudo en pantalla; null antes del primero
 * @property {(id: string) => void} load
 * @property {(page: string, section: string) => void} show — la ventana con una página
 * @property {() => void} hide
 * @property {() => boolean} isOpen — la ventana
 */

export class Navigation {
    /**
     * @param {Window} window
     * @param {NavigationTarget} target
     */
    constructor(window, target) {
        this._history = window.history;
        this._location = window.location;
        this._target = target;
        window.addEventListener('popstate', () => this.follow());
    }

    /** Muestra lo que dice la dirección. El nudo que ya está no se vuelve a cargar: perdería su forma. */
    follow() {
        const address = currentHash(this._location.hash);
        if (address !== this._location.hash) this._history.replaceState(this._history.state, '', address);
        const [name, section = ''] = this._location.hash.slice(1).split('/');
        const {currentId, load, show, hide} = this._target;
        const isPage = Object.values(OverlayPage).includes(name), current = currentId();
        if (isPage) show(name, section);
        else hide();
        const id = findEntry(name)?.id ?? current ?? CATALOG[0].id;
        if (id !== current) load(id);
    }

    /**
     * Abre la ventana, o cambia lo que muestra.
     * @param {string} page — OverlayPage
     * @param {string} section — id, o vacío
     */
    open(page, section) {
        const address = `#${page}${section && `/${section}`}`;
        // El estado marca que hay un paso anterior al que volver
        if (this._target.isOpen()) this._history.replaceState(this._history.state, '', address);
        else this._history.pushState({opened: true}, '', address);
        this._target.show(page, section);
    }

    /** Cierra la ventana y vuelve al nudo que estaba. */
    close() {
        const {opened} = this._history.state ?? {};
        this._target.hide();
        if (opened) this._history.back();
        else this.showKnot(this._target.currentId());
    }

    /**
     * Pasa de la ventana a un nudo.
     * @param {string} id
     */
    showKnot(id) {
        this._history.replaceState(null, '', `#${id}`);
        this.follow();
    }

    /** Pone en la dirección el nudo en pantalla; con la ventana abierta, manda la página. */
    update() {
        if (!this._target.isOpen()) this._history.replaceState(this._history.state, '', `#${this._target.currentId()}`);
    }
}
