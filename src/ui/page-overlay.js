/**
 * PageOverlay — La enciclopedia y la teoría en una ventana sobre el simulador.
 *
 * Cada una es una página completa, que también se puede abrir sola: acá va en un marco. Se cargan al pedirlas por
 * primera vez y quedan, así que al volver están donde se las dejó.
 */

import {isLanguageLink} from './language.js';
import {ElementId, findElement, OverlayPage} from './page.js';
import {STRINGS} from './strings.js';

/** Las direcciones de la app: a dónde llevan los enlaces que vuelven a ella. */
const APP_FILES = Object.freeze(['', 'index.html']);
const EXTENSION = '.html';
const NEW_TAB = '_blank';

/**
 * Lo que se pide desde la ventana, o con un enlace a una de sus páginas.
 * @typedef {Object} OverlayActions
 * @property {(page: string, section: string) => void} onOpen — OverlayPage, e id de una sección o vacío
 * @property {(id: string) => void} onKnot — ver este nudo en la app; vacío, el que estaba
 * @property {() => void} onClose
 */

export class PageOverlay {
    /**
     * @param {Document} document
     * @param {OverlayActions} actions
     */
    constructor(document, actions) {
        this._document = document;
        this._actions = actions;
        this._dialog = findElement(document, ElementId.OVERLAY);
        this._body = findElement(document, ElementId.OVERLAY_BODY);
        this._apart = findElement(document, ElementId.OVERLAY_APART);
        /** @type {Map<string, HTMLIFrameElement>} por OverlayPage */
        this._frames = new Map();
        document.addEventListener('click', (e) => this._followLink(e));
        findElement(document, ElementId.OVERLAY_CLOSE).addEventListener('click', actions.onClose);
        // Escape, y un clic en lo que queda a la vista del simulador
        this._dialog.addEventListener('cancel', (e) => {
            e.preventDefault();
            actions.onClose();
        });
        this._dialog.addEventListener('click', (e) => {
            if (e.target === this._dialog) actions.onClose();
        });
    }

    get isOpen() {
        return this._dialog.open;
    }

    /**
     * @param {string} page — OverlayPage
     * @param {string} [section] — id de la sección a la que ir; vacío, queda donde estaba
     */
    show(page, section = '') {
        const frame = this._usableFrame(page) ?? this._createFrame(page, section);
        for (const [name, other] of this._frames) other.hidden = name !== page;
        for (const link of this._dialog.querySelectorAll('nav a')) {
            link.ariaCurrent = targetOf(link)?.page === page ? 'page' : null;
        }
        // Sin sección queda donde estaba, y en otra pestaña se abre lo mismo
        this._apart.href = page + EXTENSION + (section ? `#${section}` : frame.contentWindow.location.hash);
        if (!this.isOpen) this._dialog.showModal();
        if (section) goTo(frame, section);
        // Para desplazarla con el teclado sin tener que tocarla antes
        frame.focus();
    }

    hide() {
        this._dialog.close();
    }

    /**
     * El marco de una página, si ya se cargó. Si quedó en otro sitio, o en el error de una carga que falló, el
     * navegador no deja leerlo: se descarta, para cargarla de nuevo.
     * @param {string} page — OverlayPage
     * @returns {HTMLIFrameElement|null}
     */
    _usableFrame(page) {
        const frame = this._frames.get(page);
        if (!frame) return null;
        if (frame.contentDocument) return frame;
        frame.remove();
        this._frames.delete(page);
        return null;
    }

    /**
     * @param {string} page — OverlayPage
     * @param {string} section
     */
    _createFrame(page, section) {
        const frame = this._document.createElement('iframe');
        frame.title = STRINGS.overlay[page];
        frame.src = page + EXTENSION;
        frame.addEventListener('load', () => {
            const inner = frame.contentDocument;
            if (!inner) return;
            inner.addEventListener('click', (e) => this._followLink(e));
            inner.addEventListener('keydown', (e) => {
                // Con una ficha abierta, Escape cierra la ficha
                if (e.key === 'Escape' && !inner.querySelector('dialog[open], :popover-open')) this._actions.onClose();
            });
            if (section) goTo(frame, section);
        });
        this._frames.set(page, frame);
        this._body.append(frame);
        return frame;
    }

    /**
     * Los enlaces entre la app y sus páginas no cambian de página: abren la ventana, la mueven o la cierran.
     * Los que van a otro sitio se abren en otra pestaña: en el marco taparían la página, y muchos no lo permiten.
     * @param {MouseEvent} e
     */
    _followLink(e) {
        // Con una tecla se pide otra pestaña, y eso lo hace el navegador
        if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        const link = e.target.closest?.('a[href]');
        if (!link || link.target || isLanguageLink(link)) return;
        if (isExternal(link)) {
            link.target = NEW_TAB;
            return;
        }
        const target = targetOf(link);
        if (!target) return;
        e.preventDefault();
        if (target.page) this._actions.onOpen(target.page, target.section);
        else this._actions.onKnot(target.section);
    }
}

/**
 * Si un enlace lleva a otro sitio.
 * @param {HTMLAnchorElement} link
 */
const isExternal = (link) => new URL(link.href).origin !== link.ownerDocument.defaultView.location.origin;

/**
 * A qué lleva un enlace de este sitio, si es a la app o a una de sus páginas.
 * @param {HTMLAnchorElement} link
 * @returns {{page: string|null, section: string}|null} `page` null: la app
 */
function targetOf(link) {
    const {pathname, hash} = new URL(link.href);
    const file = pathname.slice(pathname.lastIndexOf('/') + 1), section = hash.slice(1);
    if (APP_FILES.includes(file)) return {page: null, section};
    const page = Object.values(OverlayPage).find((name) => name + EXTENSION === file);
    return page ? {page, section} : null;
}

/**
 * Va a una sección sin sumar un paso al historial. Lo hace con la dirección del marco: en la teoría, elige el tema.
 * @param {HTMLIFrameElement} frame
 * @param {string} section — su id
 */
function goTo(frame, section) {
    // Recién creado, todavía no cargó la página: se vuelve a pedir cuando esté
    if (!frame.contentDocument?.getElementById(section)) return;
    const {location} = frame.contentWindow;
    location.replace(new URL(`#${section}`, location.href));
}
