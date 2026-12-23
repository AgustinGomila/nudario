/**
 * ControlPanel — El panel lateral: catálogo, controles y datos.
 *
 * Lee y escribe `session` y `view`, y avisa con callbacks lo que excede al panel.
 */

import {DEGREE} from '../core/geometry/rotation.js';
import {buildKnot, CATALOG, catalogEntry} from '../core/knots/catalog.js';
import {MoveType} from '../core/topology/reidemeister.js';
import {drawThumbnail} from '../render/thumbnail.js';
import {polynomialText} from './polynomial-text.js';
import {
    CssClass, ElementId, findElement, MOVE_COUNTERS, optionsOf, OptionGroup,
} from './page.js';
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
        this._element(ElementId.ALEXANDER_OPEN).addEventListener('click', onExplain);
        this._bindChoice(OptionGroup.THEME, themeChoice(document), onTheme);
        document.addEventListener('keydown', (e) => this._onKey(e));
    }

    /** @param {import('../core/knots/catalog.js').CatalogEntry} entry */
    showEntry(entry) {
        const {name, note} = STRINGS.knots[entry.id];
        this._text(ElementId.KNOT_SYMBOL, entry.symbol);
        this._text(ElementId.KNOT_NAME, name);
        this._text(ElementId.KNOT_NOTE, note);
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
     * @param {string} phase — Phase
     * @param {number} steps — pasos simulados
     */
    showPhase(phase, steps) {
        this._text(ElementId.PHASE, STRINGS.phases[phase]);
        this._text(ElementId.STEPS, STRINGS.steps(steps));
        this._text(ElementId.RELAX_TOGGLE, this._session.relaxing ? STRINGS.pause : STRINGS.relax);
    }

    /** @param {ReturnType<import('../app/knot-session.js').KnotSession['measure']>} measures */
    showMeasures({polynomial, determinant, linking, colorings, intact, components}) {
        this._text(ElementId.MEASURE_COMPONENTS, String(components));
        this._text(ElementId.MEASURE_POLYNOMIAL, polynomialText(polynomial));
        this._text(ElementId.MEASURE_DETERMINANT, String(determinant));
        this._text(ElementId.MEASURE_LINKING, STRINGS.linking(linking));
        this._text(ElementId.MEASURE_COLORINGS, STRINGS.colorings(colorings));
        this._text(ElementId.MEASURE_INTACT, intact ? STRINGS.intact : STRINGS.broken);
        this._element(ElementId.MEASURE_INTACT).classList.toggle(CssClass.BROKEN, !intact);
    }

    /** @param {Object<number, number>} counts — movimientos de Reidemeister, por MoveType */
    showMoves(counts) {
        for (const type of Object.values(MoveType)) this._text(MOVE_COUNTERS[type], String(counts[type]));
    }

    /** @param {{pieces: number, genus: number}|null} shape — null: no se muestra @param {number|null} minimum */
    showSurface(shape, minimum) {
        this._element(ElementId.SEIFERT_SHAPE).hidden = !shape;
        if (shape) this._text(ElementId.SEIFERT_SHAPE, STRINGS.surface(shape, minimum));
    }

    /** @param {boolean} on @param {number} angle — radianes */
    showFour(on, angle) {
        this._element(ElementId.FOUR).checked = on;
        for (const id of [ElementId.FOUR_PLAY, ElementId.FOUR_ANGLE, ElementId.FOUR_SPEED]) this._element(id).disabled = !on;
        this._element(ElementId.RELAX_TOGGLE).disabled = on;
        const degrees = String(Math.round(angle / DEGREE));
        if (this._element(ElementId.FOUR_ANGLE).value !== degrees) this._element(ElementId.FOUR_ANGLE).value = degrees;
    }

    _buildCatalog() {
        const list = this._element(ElementId.CATALOG);
        for (const entry of CATALOG) {
            const card = this._document.createElement('button');
            card.type = 'button';
            card.className = CssClass.CARD;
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
        this._element(ElementId.RELAX_TOGGLE).addEventListener('click', () => this._toggleRelaxing());
        this._element(ElementId.RESTART).addEventListener('click', () => this._restart());
        this._element(ElementId.RECENTER).addEventListener('click', onRecenter);

        this._bindNumber(ElementId.RADIUS, view.radius, (v) => {
            view.radius = v;
        });
        this._bindNumber(ElementId.SPEED, view.stepsPerFrame, (v) => {
            view.stepsPerFrame = v;
        });
        this._bindCheck(ElementId.WALLS, view.walls, (v) => {
            view.walls = v;
            this._enableWallControls();
        });
        this._bindCheck(ElementId.COLOR_ARCS, view.colorArcs, (v) => {
            view.colorArcs = v;
        });
        this._bindCheck(ElementId.SIGNS, view.signs, (v) => {
            view.signs = v;
        });
        this._bindCheck(ElementId.MOVES, view.moves, (v) => {
            view.moves = v;
            this._enableWallControls();
        });
        this._bindCheck(ElementId.HOLD_MOVES, view.holdMoves, (v) => {
            view.holdMoves = v;
        });
        this._enableWallControls();
        this._bindCheck(ElementId.SEIFERT, view.seifert, (v) => {
            view.seifert = v;
            this._element(ElementId.SEIFERT_OPACITY).disabled = !v;
        });
        this._bindNumber(ElementId.SEIFERT_OPACITY, view.seifertOpacity, (v) => {
            view.seifertOpacity = v;
        });
        this._element(ElementId.SEIFERT_OPACITY).disabled = !view.seifert;
        this._bindCheck(ElementId.FOUR, session.four !== null, (v) => session.setFour(v));
        this._bindCheck(ElementId.FOUR_PLAY, view.fourPlay, (v) => {
            view.fourPlay = v;
        });
        this._bindNumber(ElementId.FOUR_SPEED, view.fourSpeed, (v) => {
            view.fourSpeed = v;
        });
        this._bindNumber(ElementId.FOUR_ANGLE, 0, (degrees) => {
            session.fourAngle = degrees * DEGREE;
            // Mover el control a mano lo frena: si no, se escaparía del puntero
            view.fourPlay = this._element(ElementId.FOUR_PLAY).checked = false;
        });
        this._bindCheck(ElementId.COLOR_ALONG, view.colorAlong, (v) => {
            view.colorAlong = v;
        });
        this._bindCheck(ElementId.AUTO_ROTATE, view.autoRotate, (v) => {
            view.autoRotate = v;
            this._element(ElementId.ROTATION_SPEED).disabled = !v;
        });
        this._bindNumber(ElementId.ROTATION_SPEED, view.rotationSpeed, (v) => {
            view.rotationSpeed = v;
        });
        this._element(ElementId.ROTATION_SPEED).disabled = !view.autoRotate;
        this._bindChoice(OptionGroup.ROTATION_AXIS, view.rotationAxis, (v) => {
            view.rotationAxis = v;
        });
        this._bindChoice(OptionGroup.REPULSION, session.repulsion, (v) => {
            session.repulsion = v;
        });
        this._onRecenter = onRecenter;
    }

    /** Sin paredes no hay diagramas que marcar, y sin movimientos no hay en qué frenar. */
    _enableWallControls() {
        const {walls, moves} = this._view;
        for (const id of [ElementId.COLOR_ARCS, ElementId.SIGNS, ElementId.MOVES]) this._element(id).disabled = !walls;
        this._element(ElementId.HOLD_MOVES).disabled = !walls || !moves;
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
     * @param {string} group — OptionGroup
     * @param {string} value — la elegida al empezar
     * @param {(value: string) => void} apply
     */
    _bindChoice(group, value, apply) {
        for (const option of optionsOf(this._document, group)) {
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
        return findElement(this._document, id);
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
