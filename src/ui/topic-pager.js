/**
 * TopicPager — Los temas de la teoría, de a uno: el elegido en el índice, o con los botones del final.
 *
 * La dirección dice cuál: `theory.html#colors`. Todo se mueve con enlaces comunes, así que «Atrás» vuelve al tema
 * anterior y se los puede abrir en otra pestaña. Hasta que esto arranca, el tema lo eligen los estilos.
 */

import {CssClass, findElement, TheoryId} from './page.js';

/** Cuando el índice no entra al costado: va arriba, plegado. Igual que en styles/theory.css. */
const NARROW = '(max-width: 900px)';
/** Los temas, en orden: las secciones de la página. */
const TOPICS = 'main > section';
const HEADING = 'h2';

export class TopicPager {
    /** @param {Document} document */
    constructor(document) {
        this._document = document;
        this._window = document.defaultView;
        this._siteTitle = document.title;
        this._index = findElement(document, TheoryId.INDEX);
        this._previous = findElement(document, TheoryId.PREVIOUS);
        this._next = findElement(document, TheoryId.NEXT);
        /** @type {HTMLElement[]} */
        this._topics = [...document.querySelectorAll(TOPICS)];
        this._narrow = this._window.matchMedia(NARROW);
    }

    start() {
        this._foldIndex();
        this._narrow.addEventListener('change', () => this._foldIndex());
        this._window.addEventListener('hashchange', () => {
            this._show();
            this._goToStart();
        });
        this._show();
        this._document.body.classList.add(CssClass.PAGED);
    }

    /** Dónde está, en la lista, el tema que dice la dirección. Si no dice ninguno, el primero. */
    get _current() {
        const id = this._window.location.hash.slice(1);
        return Math.max(0, this._topics.findIndex((topic) => topic.id === id));
    }

    /** Muestra solo el tema de la dirección. */
    _show() {
        const {_topics: topics, _current: current} = this, title = titleOf(topics[current]);
        for (const [k, topic] of topics.entries()) topic.hidden = k !== current;
        for (const link of this._index.querySelectorAll('a')) {
            const isCurrent = link.hash === `#${topics[current].id}`;
            link.ariaCurrent = isCurrent ? 'page' : null;
            if (isCurrent) link.scrollIntoView({block: 'nearest'});
        }
        pointTo(this._previous, topics[current - 1]);
        pointTo(this._next, topics[current + 1]);
        this._document.title = `${title} · ${this._siteTitle}`;
        this._foldIndex();
    }

    /** Lleva la vista y el foco al comienzo del tema: el enlace que se tocó quedó en otro lado. */
    _goToStart() {
        const topic = this._topics[this._current], heading = topic.querySelector(HEADING);
        // Arriba del primero está la presentación
        if (topic === this._topics[0]) this._window.scrollTo(0, 0);
        else topic.scrollIntoView();
        heading.tabIndex = -1;
        heading.focus({preventScroll: true});
    }

    /** Al costado, el índice está siempre abierto; arriba, taparía el tema. */
    _foldIndex() {
        this._index.open = !this._narrow.matches;
    }
}

/** @param {HTMLElement} topic */
const titleOf = (topic) => topic.querySelector(HEADING).textContent;

/**
 * Un botón del final. En las puntas no lleva a ningún lado, y los estilos lo esconden.
 * @param {HTMLElement} link — con el nombre del tema en su último elemento
 * @param {HTMLElement} [topic]
 */
function pointTo(link, topic) {
    if (topic) link.setAttribute('href', `#${topic.id}`);
    else link.removeAttribute('href');
    link.lastElementChild.textContent = topic ? titleOf(topic) : '';
}
