/**
 * ControlPanel — Los controles de la página: la barra superior, el panel de cada tema y los botones debajo del nudo.
 *
 * Lee y escribe `session` y `view`, guarda lo que se elige (settings.js) y avisa con callbacks lo que excede al panel.
 */

import {DEGREE} from '../core/geometry/rotation.js';
import {buildKnot, CATALOG, catalogEntry} from '../core/knots/catalog.js';
import {MoveType} from '../core/topology/reidemeister.js';
import {lapsToReturn} from '../render/marble.js';
import {RibbonPlane} from '../render/ribbon-mesh.js';
import {drawThumbnail} from '../render/thumbnail.js';
import {ActiveLayers, LAYERS} from './active-layers.js';
import {arcPairs, drawArcs} from './arc-figure.js';
import {knotText} from './knot-text.js';
import {LivePanel} from './live-panel.js';
import {CssClass, ElementId, findElement, MOVE_COUNTERS, OptionGroup, optionsOf} from './page.js';
import {polynomialText} from './polynomial-text.js';
import {rememberSetting} from './settings.js';
import {ShapeCharts} from './shape-charts.js';
import {STRINGS} from './strings.js';
import {themeChoice} from './theme.js';
import {TopicTabs} from './topic-tabs.js';
import {TwistCharts} from './twist-charts.js';
import {DEFAULT_VIEW} from './view-options.js';

const THUMBNAIL_SIZE = 128;

/** Controles deslizantes, con la opción de ViewOptions que cambia cada uno. */
const VIEW_NUMBERS = Object.freeze([
    [ElementId.RADIUS, 'radius'],
    [ElementId.RIBBON_WIDTH, 'ribbonWidth'],
    [ElementId.HALF_TURNS, 'halfTurns'],
    [ElementId.MARBLE_SPEED, 'marbleSpeed'],
    [ElementId.ARROW_SIZE, 'arrowSize'],
    [ElementId.SPEED, 'stepsPerFrame'],
    [ElementId.REPULSION_STRENGTH, 'repulsionStrength'],
    [ElementId.INERTIA, 'inertia'],
    [ElementId.WAVE_AMPLITUDE, 'waveAmplitude'],
    [ElementId.WAVE_LENGTH, 'waveLength'],
    [ElementId.WAVE_PERIOD, 'wavePeriod'],
    [ElementId.WAVE_PULSES, 'wavePulses'],
    [ElementId.GRAVITY_STRENGTH, 'gravityStrength'],
    [ElementId.SEIFERT_OPACITY, 'seifertOpacity'],
    [ElementId.FOUR_SPEED, 'fourSpeed'],
    [ElementId.ROTATION_SPEED, 'rotationSpeed'],
]);
/** Casillas, ídem. */
const VIEW_CHECKS = Object.freeze([
    [ElementId.WALLS, 'walls'],
    [ElementId.COLOR_ARCS, 'colorArcs'],
    [ElementId.SIGNS, 'signs'],
    [ElementId.CHANGE_CROSSINGS, 'changeCrossings'],
    [ElementId.MOVES, 'moves'],
    [ElementId.HOLD_MOVES, 'holdMoves'],
    [ElementId.SEIFERT, 'seifert'],
    [ElementId.FOUR_PLAY, 'fourPlay'],
    [ElementId.COLOR_ALONG, 'colorAlong'],
    [ElementId.COLOR_CURVATURE, 'colorCurvature'],
    [ElementId.BEADS, 'beads'],
    [ElementId.RIBBON, 'ribbon'],
    [ElementId.MARBLE, 'marble'],
    [ElementId.MARBLE_TRAIL, 'marbleTrail'],
    [ElementId.ORIENTATION, 'orientation'],
    [ElementId.AUTO_ROTATE, 'autoRotate'],
    [ElementId.LIVE_DATA, 'live'],
    [ElementId.WAVE, 'waving'],
    [ElementId.PINNING, 'pinning'],
    [ElementId.GRAVITY, 'gravity'],
]);
/** La cuerda tiene un color y una forma por vez: prender una casilla apaga la otra de su grupo. */
const EXCLUSIVE = Object.freeze([
    [ElementId.COLOR_ALONG, ElementId.COLOR_CURVATURE], [ElementId.BEADS, ElementId.RIBBON],
]);
/** Los que cambian cómo se acomoda el nudo: un recorrido que no los elige los necesita en su valor inicial. */
const TOUR_NUMBERS = Object.freeze([
    [ElementId.REPULSION_STRENGTH, 'repulsionStrength'], [ElementId.INERTIA, 'inertia'],
    [ElementId.WAVE_AMPLITUDE, 'waveAmplitude'], [ElementId.WAVE_LENGTH, 'waveLength'],
    [ElementId.WAVE_PERIOD, 'wavePeriod'], [ElementId.WAVE_PULSES, 'wavePulses'],
]);
/** Son del nudo que se está viendo: al terminar un recorrido se apagan, aunque antes estuvieran prendidas en otro. */
const KNOT_CHECKS = Object.freeze([ElementId.FOUR, ElementId.UNTANGLE]);
/** Los que marcan algo en las paredes. */
const WALL_CHECKS = Object.freeze([
    ElementId.COLOR_ARCS, ElementId.SIGNS, ElementId.CHANGE_CROSSINGS, ElementId.MOVES,
]);
/** Los que dan forma a los pulsos. */
const WAVE_CONTROLS = Object.freeze([
    ElementId.WAVE_AMPLITUDE, ElementId.WAVE_LENGTH, ElementId.WAVE_PERIOD, ElementId.WAVE_PULSES,
]);
/** Los que solo sirven en 4D. */
const FOUR_CONTROLS = Object.freeze([ElementId.FOUR_PLAY, ElementId.FOUR_ANGLE, ElementId.FOUR_SPEED]);

/**
 * Lo que el panel usa de la sesión.
 * @typedef {Object} PanelSession
 * @property {NonNullable<ReturnType<typeof import('../core/knots/entries.js').findEntry>>} entry — el nudo elegido
 * @property {boolean} relaxing
 * @property {string} repulsion — Repulsion
 * @property {Object|null} four — null: no está en 4D
 * @property {number} fourAngle — radianes
 * @property {(on: boolean) => void} setFour
 * @property {Object|null} untangler — null: no se está desatando
 * @property {(on: boolean) => void} setUntangling
 */

/**
 * Datos del nudo a la vista.
 * @typedef {Object} Measures
 * @property {number[]} polynomial — de Alexander, por potencia de t
 * @property {number} determinant
 * @property {number} colorings — cuántos coloreos con tres colores
 * @property {ReturnType<typeof import('../core/topology/crossings.js').linkingNumbers>} linking
 * @property {boolean} intact — conserva el polinomio con el que empezó
 * @property {boolean} untangling — se lo desata en 4D: es normal que cambie
 * @property {import('../core/topology/arc-presentation.js').ArcPresentation|null} arcs — null: no es del que se ve
 * @property {number} components
 * @property {number} length — de la cuerda, en lados
 */

export class ControlPanel {
    /**
     * @param {Document} document
     * @param {Object} options
     * @param {PanelSession} options.session
     * @param {import('./view-options.js').ViewOptions} options.view — el panel la modifica
     * @param {{strandsCss: string[]}} options.theme
     * @param {(id: string) => void} options.onSelect
     * @param {() => void} options.onRecenter
     * @param {() => void} options.onDraw — abrir la ventana para dibujar
     * @param {() => void} options.onCeltic — abrir la ventana de los nudos célticos
     * @param {() => void} options.onExport — abrir la ventana para exportar
     * @param {() => void} options.onExplain — abrir el polinomio paso a paso
     * @param {(choice: string) => void} options.onTheme — ThemeChoice
     */
    constructor(document, {
        session, view, theme, onSelect, onRecenter, onDraw, onCeltic, onExport, onExplain, onTheme,
    }) {
        this._document = document;
        this._session = session;
        this._view = view;
        this._onSelect = onSelect;
        this._cards = new Map();
        /** Las casillas las está cambiando la app, y no quien la usa: no se guardan. */
        this._arranging = false;
        /**
         * Lo que cambió el recorrido, con lo que hay que hacer para que vuelva a como estaba. Por control: su id, o el
         * grupo de opciones.
         * @type {Map<string, () => void>}
         */
        this._undo = new Map();
        /** @type {Measures['arcs']|undefined} — la que está dibujada; undefined: todavía nada */
        this._arcs = undefined;
        this._tabs = new TopicTabs(this._element(ElementId.TOPICS), this._element(ElementId.PANEL),
            this._element(ElementId.PANEL_HIDE));
        this._layers = new ActiveLayers(document);
        this._live = new LivePanel(document, {x: view.liveX, y: view.liveY, fold: view.liveFold}, {
            onMove: ({x, y}) => {
                this._setView('liveX', x);
                this._setView('liveY', y);
            },
            onFold: (fold) => this._setView('liveFold', fold),
        });
        this._element(ElementId.LIVE_CLOSE).addEventListener('click', () => this._element(ElementId.LIVE_DATA).click());
        this._shapeCharts = new ShapeCharts(this._element(ElementId.LIVE_BODY));
        this._twistCharts = new TwistCharts(this._element(ElementId.LIVE_BODY));
        this._buildCatalog();
        this.showTheme(theme);
        this._bindControls(onRecenter);
        this._element(ElementId.DRAWING_OPEN).addEventListener('click', onDraw);
        this._element(ElementId.CELTIC_OPEN).addEventListener('click', onCeltic);
        this._element(ElementId.EXPORT_OPEN).addEventListener('click', onExport);
        this._element(ElementId.ALEXANDER_OPEN).addEventListener('click', onExplain);
        this._bindChoice(OptionGroup.THEME, themeChoice(document), onTheme);
        document.addEventListener('keydown', (e) => this._onKey(e));
    }

    /** @param {Parameters<typeof knotText>[0]} entry */
    showEntry(entry) {
        const {name, note} = knotText(entry);
        this._text(ElementId.KNOT_SYMBOL, entry.symbol);
        this._text(ElementId.KNOT_NAME, name);
        this._text(ElementId.KNOT_NOTE, note);
        for (const [id, card] of this._cards) card.setAttribute('aria-pressed', String(id === entry.id));
    }

    /**
     * El tema elegido, que puede venir de otra pestaña, y las miniaturas con sus colores.
     * @param {{strandsCss: string[]}} theme
     */
    showTheme({strandsCss}) {
        const choice = themeChoice(this._document);
        for (const option of optionsOf(this._document, OptionGroup.THEME)) option.checked = option.value === choice;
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

    /** @param {Measures} measures */
    showMeasures({polynomial, determinant, linking, colorings, intact, untangling, arcs, components}) {
        this._text(ElementId.MEASURE_COMPONENTS, String(components));
        this._text(ElementId.MEASURE_POLYNOMIAL, polynomialText(polynomial));
        this._text(ElementId.MEASURE_DETERMINANT, String(determinant));
        this._text(ElementId.MEASURE_LINKING, STRINGS.linking(linking));
        this._text(ElementId.MEASURE_COLORINGS, STRINGS.colorings(colorings));
        this._text(ElementId.MEASURE_INTACT, intact ? STRINGS.intact : untangling ? STRINGS.untangled : STRINGS.broken);
        this._element(ElementId.MEASURE_INTACT).classList.toggle(CssClass.BROKEN, !intact && !untangling);
        this._showArcs(arcs);
    }

    /** @param {Measures['arcs']} arcs — la misma de antes no se dibuja de nuevo */
    _showArcs(arcs) {
        if (arcs === this._arcs) return;
        this._arcs = arcs;
        this._element(ElementId.ARCS).hidden = !arcs;
        this._text(ElementId.MEASURE_ARCS, STRINGS.arcs.count(arcs));
        if (!arcs) return;
        drawArcs(this._element(ElementId.ARCS_DRAWING), arcs);
        this._text(ElementId.ARCS_PAIRS, arcPairs(arcs));
    }

    /** Otro nudo: el gráfico empieza de nuevo. @param {import('./shape-charts.js').ShapeFloors} floors */
    restartShape(floors) {
        this._shapeCharts.restart(floors);
    }

    /** Ahora se sabe mejor qué nudo es. @param {import('./shape-charts.js').ShapeFloors} floors */
    showShapeFloors(floors) {
        this._shapeCharts.floors = floors;
    }

    /** @param {import('./shape-charts.js').ShapeSample} sample */
    addShape(sample) {
        this._shapeCharts.add(sample);
    }

    /** Se llama en cada cuadro. */
    showShape() {
        this._shapeCharts.update();
        this._twistCharts.update();
    }

    /** @param {import('./twist-charts.js').TwistSample} sample */
    addTwist(sample) {
        this._twistCharts.add(sample);
    }

    /** Ya no hay cinta, o es de otro nudo. */
    clearTwist() {
        this._twistCharts.clear();
    }

    /** @param {Object<number, number>} counts — movimientos de Reidemeister, por MoveType */
    showMoves(counts) {
        for (const type of Object.values(MoveType)) this._text(MOVE_COUNTERS[type], String(counts[type]));
    }

    /**
     * Apaga todo lo que marca o cambia el nudo.
     * @param {readonly string[]} [except] — casillas que quedan como están
     */
    clearLayers(except = []) {
        for (const id of LAYERS) if (!except.includes(id)) this._check(id, false);
    }

    /**
     * Deja las opciones como las pide un paso de un recorrido.
     * @param {import('./tours.js').TourStep} step
     */
    arrange({layers, topic, repulsion, relaxing, numbers}) {
        for (const id of [ElementId.WALLS, ElementId.FOUR_PLAY, ...layers]) this._check(id, true);
        for (const [id, option] of TOUR_NUMBERS) this._setNumber(id, numbers[id] ?? DEFAULT_VIEW[option]);
        const {repulsion: chosen, relaxing: wasRelaxing} = this._session;
        if (chosen !== repulsion) this._undoLater(OptionGroup.REPULSION, () => this._setRepulsion(chosen));
        this._setRepulsion(repulsion);
        if (wasRelaxing !== relaxing) {
            this._undoLater(ElementId.RELAX_TOGGLE, () => {
                this._session.relaxing = wasRelaxing;
            });
            this._session.relaxing = relaxing;
        }
        this._tabs.show(topic);
    }

    /** Al terminar un recorrido, vuelve a como estaba lo que él cambió. Lo que se tocó a mano queda como se lo dejó. */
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

    /** En el celular, esconde o muestra la hoja con las opciones. @param {boolean} on */
    collapse(on) {
        this._tabs.collapse(on);
    }

    /** Cuántas caras tiene la cinta. */
    showRibbon() {
        const {ribbon, halfTurns, ribbonPlane} = this._view;
        if (!ribbon) return;
        const link = this._session.knot.components.length > 1;
        this._text(ElementId.RIBBON_SIDES, STRINGS.ribbon(halfTurns, ribbonPlane === RibbonPlane.CROSS, link));
    }

    /**
     * En los datos en vivo, por qué vuelta va la canica de la primera cuerda.
     * @param {number|null} travelled — lo que rodó, en lados; null si no hay
     */
    showMarble(travelled) {
        const row = this._element(ElementId.LIVE_MARBLE), {halfTurns, ribbonPlane} = this._view;
        row.hidden = travelled === null;
        if (travelled === null) return;
        const laps = lapsToReturn(halfTurns), lap = Math.floor(travelled / this._session.knot.components[0].count);
        this._text(ElementId.LIVE_MARBLE, STRINGS.marble(lap % laps, laps, ribbonPlane === RibbonPlane.CROSS));
    }

    /** Etiquetas de lo que está prendido. */
    showLayers() {
        this._layers.update();
    }

    /** @param {{pieces: number, genus: number}|null} shape — null: no se muestra @param {number|null} minimum */
    showSurface(shape, minimum) {
        this._element(ElementId.SEIFERT_SHAPE).hidden = !shape;
        if (shape) this._text(ElementId.SEIFERT_SHAPE, STRINGS.surface(shape, minimum));
    }

    /** @param {boolean} on @param {number} angle — radianes */
    showFour(on, angle) {
        this._element(ElementId.FOUR).checked = on;
        for (const id of FOUR_CONTROLS) this._element(id).disabled = !on;
        this._element(ElementId.RELAX_TOGGLE).disabled = on;
        const degrees = String(Math.round(angle / DEGREE));
        if (this._element(ElementId.FOUR_ANGLE).value !== degrees) this._element(ElementId.FOUR_ANGLE).value = degrees;
    }

    /** @param {boolean} on — se está desatando en 4D, o ya se desató */
    showUntangling(on) {
        this._element(ElementId.UNTANGLE).checked = on;
        this._element(ElementId.HEIGHT_SCALE).hidden = !on;
        for (const option of optionsOf(this._document, OptionGroup.REPULSION)) option.disabled = on;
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

        for (const [id, option] of VIEW_NUMBERS) this._bindNumber(id, view[option], (v) => this._setView(option, v));
        for (const [id, option] of VIEW_CHECKS) this._bindCheck(id, view[option], (v) => this._setView(option, v));
        this._bindChoice(OptionGroup.RIBBON_PLANE, view.ribbonPlane, (v) => this._setView('ribbonPlane', v));
        this._bindChoice(OptionGroup.ROTATION_AXIS, view.rotationAxis, (v) => this._setView('rotationAxis', v));
        this._enableControls();

        this._bindCheck(ElementId.UNTANGLE, session.untangler !== null, (v) => session.setUntangling(v));
        this._bindCheck(ElementId.FOUR, session.four !== null, (v) => session.setFour(v));
        this._bindNumber(ElementId.FOUR_ANGLE, 0, (degrees) => {
            session.fourAngle = degrees * DEGREE;
            // Mover el control a mano lo frena: si no, se escaparía del puntero
            view.fourPlay = this._element(ElementId.FOUR_PLAY).checked = false;
        });
        this._bindChoice(OptionGroup.REPULSION, session.repulsion, (v) => {
            session.repulsion = v;
            this._undo.delete(OptionGroup.REPULSION);
            this._remember('repulsion', v);
        });
        this._onRecenter = onRecenter;
    }

    /**
     * Cambia una opción de la vista.
     * @param {keyof import('./view-options.js').ViewOptions} option
     * @param {number|boolean|string} value
     */
    _setView(option, value) {
        this._view[option] = value;
        this._enableControls();
        this._remember(option, value);
    }

    /**
     * Guarda una opción para la próxima vez.
     * @param {keyof import('./settings.js').Settings} name
     * @param {number|boolean|string} value
     */
    _remember(name, value) {
        if (!this._arranging) rememberSetting(name, value);
    }

    /** Apaga los controles que no harían nada: sin paredes, por ejemplo, no hay diagramas que marcar. */
    _enableControls() {
        const {walls, moves, seifert, autoRotate, waving, gravity, colorCurvature, ribbon, live} = this._view;
        const {marble, orientation} = this._view;
        for (const id of WALL_CHECKS) this._element(id).disabled = !walls;
        this._live.show(live);
        this._element(ElementId.HOLD_MOVES).disabled = !walls || !moves;
        this._element(ElementId.SEIFERT_OPACITY).disabled = !seifert;
        this._element(ElementId.ROTATION_SPEED).disabled = !autoRotate;
        for (const id of WAVE_CONTROLS) this._element(id).disabled = !waving;
        this._element(ElementId.GRAVITY_STRENGTH).disabled = !gravity;
        this._element(ElementId.CURVATURE_SCALE).hidden = !colorCurvature;
        // La cinta tiene su ancho
        this._element(ElementId.RADIUS).disabled = ribbon;
        for (const id of [ElementId.RIBBON_WIDTH, ElementId.HALF_TURNS, ElementId.MARBLE]) {
            this._element(id).disabled = !ribbon;
        }
        for (const id of [ElementId.MARBLE_SPEED, ElementId.MARBLE_TRAIL]) {
            this._element(id).disabled = !ribbon || !marble;
        }
        this._element(ElementId.ARROW_SIZE).disabled = !orientation;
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
        // El control no pasa de sus límites: lo guardado, que puede venir de otra versión, tampoco
        if (input.valueAsNumber !== value) apply(input.valueAsNumber);
        input.addEventListener('input', () => {
            if (!this._arranging) this._undo.delete(id);
            apply(input.valueAsNumber);
        });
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
        input.addEventListener('change', () => {
            // Elegida a mano, ya no vuelve al terminar el recorrido
            if (!this._arranging) this._undo.delete(id);
            apply(input.checked);
            if (input.checked) this._turnOffOthers(id);
        });
    }

    /**
     * Apaga el otro color, o la otra forma, de la cuerda; también para la próxima vez.
     * @param {string} chosen — id de la casilla que se prendió
     */
    _turnOffOthers(chosen) {
        const group = EXCLUSIVE.find((ids) => ids.includes(chosen)) ?? [];
        for (const [id, option] of VIEW_CHECKS) {
            if (id === chosen || !group.includes(id)) continue;
            if (!this._arranging) this._undo.delete(id);
            if (!this._view[option]) continue;
            this._element(id).checked = false;
            this._setView(option, false);
        }
    }

    /**
     * Cambia una casilla como si se la tocara, pero sin guardarla; también si está apagada, que se actualiza recién en
     * el próximo cuadro.
     * @param {string} id
     * @param {boolean} on
     */
    _check(id, on) {
        const input = this._element(id);
        if (input.checked === on) return;
        const before = !on && !KNOT_CHECKS.includes(id);
        this._undoLater(id, () => this._check(id, before));
        input.checked = on;
        this._arrange(input, 'change');
    }

    /**
     * Ídem, un control deslizante.
     * @param {string} id
     * @param {number} value
     */
    _setNumber(id, value) {
        const input = this._element(id), before = input.valueAsNumber;
        if (before === value) return;
        this._undoLater(id, () => this._setNumber(id, before));
        input.value = String(value);
        this._arrange(input, 'input');
    }

    /**
     * Avisa que cambió un control, sin que cuente como elegido a mano.
     * @param {HTMLElement} input
     * @param {string} event — el del navegador
     */
    _arrange(input, event) {
        this._arranging = true;
        input.dispatchEvent(new Event(event));
        this._arranging = false;
    }

    /**
     * Atajos de teclado.
     * @param {KeyboardEvent} e
     */
    _onKey(e) {
        // En un control o en una ventana abierta, las teclas son de ahí
        if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('button, input, summary, a, dialog')) return;
        const action = {
            ' ': () => this._toggleRelaxing(), r: () => this._restart(), c: () => this._onRecenter(),
        }[e.key.toLowerCase()];
        if (!action) return;
        e.preventDefault();
        action();
    }

    _toggleRelaxing() {
        if (this._session.four) return;
        this._undo.delete(ElementId.RELAX_TOGGLE);
        this._session.relaxing = !this._session.relaxing;
    }

    _restart() {
        const {entry} = this._session;
        // Con cruces cambiados, vuelve al nudo del que salió
        this._onSelect(entry.changes?.from.id ?? entry.id);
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
