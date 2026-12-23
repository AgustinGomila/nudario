/**
 * ControlPanel — El panel lateral: catálogo, controles y datos.
 *
 * Lee y escribe `session` y `view`, y avisa con callbacks lo que excede al panel.
 */

import {buildKnot, CATALOG, catalogEntry} from '../core/knots/catalog.js';
import {drawThumbnail} from '../render/thumbnail.js';
import {polynomialText} from './polynomial-text.js';
import {STRINGS} from './strings.js';
import {themeChoice} from './theme.js';

const THUMBNAIL_SIZE = 128;

export class ControlPanel {
    /**
     * @param {Document} document
     * @param {Object} options
     * @param {import('../app/knot-session.js').KnotSession} options.session
     * @param {{radius: number, walls: boolean, colorArcs: boolean, signs: boolean, moves: boolean, holdMoves: boolean,
     *   seifert: boolean, seifertOpacity: number, colorAlong: boolean, fourPlay: boolean, fourSpeed: number, autoRotate: boolean,
     *   rotationAxis: 'x'|'y'|'z', rotationSpeed: number, stepsPerFrame: number}} options.view
     * @param {{strandsCss: string[]}} options.theme
     * @param {(id: string) => void} options.onSelect
     * @param {() => void} options.onRecenter
     * @param {() => void} options.onExplain — abrir el polinomio paso a paso
     * @param {(choice: string) => void} options.onTheme — ThemeChoice
     */
    constructor(document, {session, view, theme, onSelect, onRecenter, onExplain, onTheme}) {
        this._document = document;
        this._session = session;
        this._view = view;
        this._onSelect = onSelect;
        this._cards = new Map();
        this._buildCatalog();
        this.showTheme(theme);
        this._bindControls(onRecenter);
        this._element('alexander-open').addEventListener('click', onExplain);
        this._bindChoice('theme', themeChoice(document), onTheme);
        document.addEventListener('keydown', (e) => this._onKey(e));
    }

    /** @param {import('../core/knots/catalog.js').CatalogEntry} entry */
    showEntry(entry) {
        const {name, note} = STRINGS.knots[entry.id];
        this._text('knot-symbol', entry.symbol);
        this._text('knot-name', name);
        this._text('knot-note', note);
        for (const [id, card] of this._cards) card.setAttribute('aria-pressed', String(id === entry.id));
    }

    /**
     * Las miniaturas se dibujan con los colores del tema.
     * @param {{strandsCss: string[]}} theme
     */
    showTheme({strandsCss}) {
        for (const [id, card] of this._cards) {
            drawThumbnail(card.querySelector('canvas'), buildKnot(catalogEntry(id)), strandsCss);
        }
    }

    /**
     * Estado de la relajación.
     * @param {string} phase — Phase, o 'held' si está frenado en un movimiento de Reidemeister
     * @param {number} steps — pasos simulados
     */
    showPhase(phase, steps) {
        this._text('phase', STRINGS.phases[phase]);
        this._text('steps', STRINGS.steps(steps));
        this._text('relax-toggle', this._session.relaxing ? STRINGS.pause : STRINGS.relax);
    }

    /** @param {ReturnType<import('../app/knot-session.js').KnotSession['measure']>} measures */
    showMeasures({polynomial, determinant, linking, colorings, intact, components}) {
        this._text('measure-components', String(components));
        this._text('measure-polynomial', polynomialText(polynomial));
        this._text('measure-determinant', String(determinant));
        this._text('measure-linking', STRINGS.linking(linking));
        this._text('measure-colorings', STRINGS.colorings(colorings));
        this._text('measure-intact', intact ? STRINGS.intact : STRINGS.broken);
        this._element('measure-intact').classList.toggle('is-broken', !intact);
    }

    /** @param {{1: number, 2: number, 3: number}} counts — movimientos de Reidemeister por tipo */
    showMoves(counts) {
        for (const type of [1, 2, 3]) this._text(`moves-${type}`, String(counts[type]));
    }

    /** @param {{pieces: number, genus: number}|null} shape — null: no se muestra @param {number|null} minimum */
    showSurface(shape, minimum) {
        this._element('seifert-shape').hidden = !shape;
        if (shape) this._text('seifert-shape', STRINGS.surface(shape, minimum));
    }

    /** @param {boolean} on @param {number} angle — radianes */
    showFour(on, angle) {
        this._element('four').checked = on;
        for (const id of ['four-play', 'four-angle', 'four-speed']) this._element(id).disabled = !on;
        this._element('relax-toggle').disabled = on;
        const degrees = String(Math.round(angle * 180 / Math.PI));
        if (this._element('four-angle').value !== degrees) this._element('four-angle').value = degrees;
    }

    _buildCatalog() {
        const list = this._element('catalog');
        for (const entry of CATALOG) {
            const card = this._document.createElement('button');
            card.type = 'button';
            card.className = 'card';
            const canvas = this._document.createElement('canvas');
            canvas.width = canvas.height = THUMBNAIL_SIZE;
            canvas.setAttribute('aria-hidden', 'true');
            const name = this._document.createElement('span');
            name.textContent = STRINGS.knots[entry.id].name;
            card.append(canvas, name);
            card.addEventListener('click', () => this._onSelect(entry.id));
            this._cards.set(entry.id, card);
            list.append(card);
        }
    }

    /**
     * Une cada control con lo que cambia, y le pone su valor inicial.
     * @param {() => void} onRecenter
     */
    _bindControls(onRecenter) {
        const session = this._session, view = this._view;
        this._element('relax-toggle').addEventListener('click', () => this._toggleRelaxing());
        this._element('restart').addEventListener('click', () => this._restart());
        this._element('recenter').addEventListener('click', onRecenter);

        this._bindNumber('radius', view.radius, (v) => {
            view.radius = v;
        });
        this._bindNumber('speed', view.stepsPerFrame, (v) => {
            view.stepsPerFrame = v;
        });
        this._bindCheck('walls', view.walls, (v) => {
            view.walls = v;
            this._enableWallControls();
        });
        this._bindCheck('color-arcs', view.colorArcs, (v) => {
            view.colorArcs = v;
        });
        this._bindCheck('signs', view.signs, (v) => {
            view.signs = v;
        });
        this._bindCheck('moves', view.moves, (v) => {
            view.moves = v;
            this._enableWallControls();
        });
        this._bindCheck('hold-moves', view.holdMoves, (v) => {
            view.holdMoves = v;
        });
        this._enableWallControls();
        this._bindCheck('seifert', view.seifert, (v) => {
            view.seifert = v;
            this._element('seifert-opacity').disabled = !v;
        });
        this._bindNumber('seifert-opacity', view.seifertOpacity, (v) => {
            view.seifertOpacity = v;
        });
        this._element('seifert-opacity').disabled = !view.seifert;
        this._bindCheck('four', session.four !== null, (v) => session.setFour(v));
        this._bindCheck('four-play', view.fourPlay, (v) => {
            view.fourPlay = v;
        });
        this._bindNumber('four-speed', view.fourSpeed, (v) => {
            view.fourSpeed = v;
        });
        this._bindNumber('four-angle', 0, (degrees) => {
            session.fourAngle = degrees * Math.PI / 180;
            // Mover el control a mano lo frena: si no, se escaparía del puntero
            view.fourPlay = this._element('four-play').checked = false;
        });
        this._bindCheck('color-along', view.colorAlong, (v) => {
            view.colorAlong = v;
        });
        this._bindCheck('auto-rotate', view.autoRotate, (v) => {
            view.autoRotate = v;
            this._element('rotation-speed').disabled = !v;
        });
        this._bindNumber('rotation-speed', view.rotationSpeed, (v) => {
            view.rotationSpeed = v;
        });
        this._element('rotation-speed').disabled = !view.autoRotate;
        this._bindChoice('rotation-axis', view.rotationAxis, (v) => {
            view.rotationAxis = v;
        });
        this._bindChoice('repulsion', session.repulsion, (v) => {
            session.repulsion = v;
        });
        this._onRecenter = onRecenter;
    }

    /** Sin paredes no hay diagramas que marcar, y sin movimientos no hay en qué frenar. */
    _enableWallControls() {
        const {walls, moves} = this._view;
        for (const id of ['color-arcs', 'signs', 'moves']) this._element(id).disabled = !walls;
        this._element('hold-moves').disabled = !walls || !moves;
    }

    /**
     * Une un control deslizante.
     * @param {string} id
     * @param {number} value — inicial
     * @param {(value: number) => void} apply
     */
    _bindNumber(id, value, apply) {
        const input = this._element(id);
        input.value = String(value);
        input.addEventListener('input', () => apply(input.valueAsNumber));
    }

    /**
     * Une un grupo de opciones, de las que se elige una.
     * @param {string} name — el de los controles del grupo
     * @param {string} value — la elegida al empezar
     * @param {(value: string) => void} apply
     */
    _bindChoice(name, value, apply) {
        for (const option of this._document.querySelectorAll(`input[name="${name}"]`)) {
            option.checked = option.value === value;
            option.addEventListener('change', () => apply(option.value));
        }
    }

    /**
     * Une una casilla.
     * @param {string} id
     * @param {boolean} value — inicial
     * @param {(checked: boolean) => void} apply
     */
    _bindCheck(id, value, apply) {
        const input = this._element(id);
        input.checked = value;
        input.addEventListener('change', () => apply(input.checked));
    }

    /**
     * Atajos de teclado.
     * @param {KeyboardEvent} e
     */
    _onKey(e) {
        // En un control o en una ventana abierta, las teclas son de ahí
        if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('button, input, dialog')) return;
        const action = {
            ' ': () => this._toggleRelaxing(), r: () => this._restart(), c: () => this._onRecenter(),
        }[e.key.toLowerCase()];
        if (!action) return;
        e.preventDefault();
        action();
    }

    _toggleRelaxing() {
        if (this._session.four) return;
        this._session.relaxing = !this._session.relaxing;
    }

    _restart() {
        this._onSelect(this._session.entry.id);
    }

    /**
     * Busca un elemento que tiene que estar en la página.
     * @param {string} id
     */
    _element(id) {
        const element = this._document.getElementById(id);
        if (!element) throw new Error(`Falta #${id} en la página`);
        return element;
    }

    /**
     * Escribe solo si cambió: se llama en cada cuadro.
     * @param {string} id
     * @param {string} text
     */
    _text(id, text) {
        const element = this._element(id);
        if (element.textContent !== text) element.textContent = text;
    }
}
