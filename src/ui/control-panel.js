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
import {RopeShape} from '../render/rope-shape.js';
import {drawThumbnail} from '../render/thumbnail.js';
import {ActiveLayers} from './active-layers.js';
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
import {TourOptions} from './tour-options.js';
import {TwistCharts} from './twist-charts.js';
import {RopeColoring} from './view-options.js';

const THUMBNAIL_SIZE = 128;

/** Controles deslizantes, con la opción de ViewOptions que cambia cada uno. */
const VIEW_NUMBERS = Object.freeze([
    [ElementId.RADIUS, 'radius'],
    [ElementId.ROPE_OPACITY, 'ropeOpacity'],
    [ElementId.RIBBON_WIDTH, 'ribbonWidth'],
    [ElementId.HALF_TURNS, 'halfTurns'],
    [ElementId.MARBLE_SPEED, 'marbleSpeed'],
    [ElementId.RIDE_DISTANCE, 'rideDistance'],
    [ElementId.LOOK_AHEAD, 'lookAhead'],
    [ElementId.ARROW_SIZE, 'arrowSize'],
    [ElementId.WALL_OPACITY, 'wallOpacity'],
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
    [ElementId.PLAIN_DIAGRAMS, 'plainDiagrams'],
    [ElementId.COLOR_ARCS, 'colorArcs'],
    [ElementId.BALANCED_NUMBERS, 'balancedNumbers'],
    [ElementId.SIGNS, 'signs'],
    [ElementId.CHANGE_CROSSINGS, 'changeCrossings'],
    [ElementId.MOVES, 'moves'],
    [ElementId.HOLD_MOVES, 'holdMoves'],
    [ElementId.SEIFERT, 'seifert'],
    [ElementId.FOUR_PLAY, 'fourPlay'],
    [ElementId.MARBLE, 'marble'],
    [ElementId.MARBLE_TRAIL, 'marbleTrail'],
    [ElementId.ORIENTATION, 'orientation'],
    [ElementId.AUTO_ROTATE, 'autoRotate'],
    [ElementId.TUMBLING, 'tumbling'],
    [ElementId.LIVE_DATA, 'live'],
    [ElementId.DIAGNOSTICS_ON, 'diagnostics'],
    [ElementId.WAVE, 'waving'],
    [ElementId.WAVE_SINGLE, 'waveSingle'],
    [ElementId.PINNING, 'pinning'],
    [ElementId.GRAVITY, 'gravity'],
]);
/** Opciones entre varias, ídem. */
const VIEW_CHOICES = Object.freeze([
    [OptionGroup.ROPE_SHAPE, 'shape'],
    [OptionGroup.ROPE_COLORING, 'coloring'],
    [OptionGroup.RIBBON_PLANE, 'ribbonPlane'],
    [OptionGroup.CROSSING_ACTION, 'crossingAction'],
]);
/** Los que cambian algo en las paredes. */
const WALL_CONTROLS = Object.freeze([
    ElementId.WALL_OPACITY, ElementId.PLAIN_DIAGRAMS,
    ElementId.COLOR_ARCS, ElementId.BALANCED_NUMBERS, ElementId.SIGNS, ElementId.CHANGE_CROSSINGS, ElementId.MOVES,
]);
/** Los que dan forma a las ondas. */
const WAVE_CONTROLS = Object.freeze([
    ElementId.WAVE_AMPLITUDE, ElementId.WAVE_LENGTH, ElementId.WAVE_PERIOD, ElementId.WAVE_PULSES,
    ElementId.WAVE_SINGLE,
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
     * @param {() => void} options.onNextRope — viajando, pasar a otra cuerda
     * @param {() => void} options.onDraw — abrir la ventana para dibujar
     * @param {() => void} options.onCeltic — abrir la ventana de los nudos célticos
     * @param {() => void} options.onExport — abrir la ventana para exportar
     * @param {() => void} options.onExplain — abrir el polinomio paso a paso
     * @param {(choice: string) => void} options.onTheme — ThemeChoice
     */
    constructor(document, {
        session, view, theme, onSelect, onRecenter, onNextRope, onDraw, onCeltic, onExport, onExplain, onTheme,
    }) {
        this._document = document;
        this._session = session;
        this._view = view;
        this._onSelect = onSelect;
        this._cards = new Map();
        this._tour = new TourOptions(document, session);
        /** @type {Measures['arcs']|undefined} — la que está dibujada; undefined: todavía nada */
        this._arcs = undefined;
        this._tabs = new TopicTabs(this._element(ElementId.TOPICS), this._element(ElementId.PANEL),
            this._element(ElementId.PANEL_HIDE));
        this._layers = new ActiveLayers(document);
        this._live = this._createFloating({
            root: ElementId.LIVE, title: ElementId.LIVE_TITLE, body: ElementId.LIVE_BODY,
        }, {x: 'liveX', y: 'liveY', fold: 'liveFold'}, ElementId.LIVE_CLOSE, ElementId.LIVE_DATA);
        this._diagnostics = this._createFloating({
                root: ElementId.DIAGNOSTICS, title: ElementId.DIAGNOSTICS_TITLE, body: ElementId.DIAGNOSTICS_BODY,
            }, {x: 'diagnosticsX', y: 'diagnosticsY', fold: 'diagnosticsFold'}, ElementId.DIAGNOSTICS_CLOSE,
            ElementId.DIAGNOSTICS_ON);
        this._shapeCharts = new ShapeCharts(this._element(ElementId.LIVE_BODY));
        this._twistCharts = new TwistCharts(this._element(ElementId.LIVE_BODY));
        this._buildCatalog();
        this.showTheme(theme);
        this._bindControls(onRecenter);
        this._element(ElementId.RIDE_NEXT).addEventListener('click', onNextRope);
        this._element(ElementId.DRAWING_OPEN).addEventListener('click', onDraw);
        this._element(ElementId.CELTIC_OPEN).addEventListener('click', onCeltic);
        this._element(ElementId.EXPORT_OPEN).addEventListener('click', onExport);
        this._element(ElementId.ALEXANDER_OPEN).addEventListener('click', onExplain);
        this._bindChoice(OptionGroup.THEME, themeChoice(document), onTheme);
        document.addEventListener('keydown', (e) => this._onKey(e));
    }

    /**
     * Un cuadro que flota sobre el dibujo, y recuerda dónde se lo dejó.
     * @param {import('./live-panel.js').LiveParts} parts
     * @param {{x: string, y: string, fold: string}} options — en qué opción de ViewOptions va cada cosa
     * @param {string} close — id del botón que lo cierra
     * @param {string} check — id de la casilla que lo muestra
     */
    _createFloating(parts, options, close, check) {
        const {_view: view} = this;
        this._element(close).addEventListener('click', () => this._element(check).click());
        return new LivePanel(this._document, parts, {
            x: view[options.x], y: view[options.y], fold: view[options.fold],
        }, {
            onMove: ({x, y}) => {
                this._setView(options.x, x);
                this._setView(options.y, y);
            },
            onFold: (fold) => this._setView(options.fold, fold),
        });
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
        this._showRelaxing(this._session.relaxing);
    }

    /** El botón muestra un ícono, y dice lo que hace. @param {boolean} on */
    _showRelaxing(on) {
        const button = this._element(ElementId.RELAX_TOGGLE), action = on ? STRINGS.pause : STRINGS.relax;
        if (button.ariaLabel === action) return;
        button.ariaLabel = action;
        button.title = STRINGS.relaxHint(action);
        button.classList.toggle(CssClass.PAUSED, !on);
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

    /** La ventana de los datos en vivo está abierta: vale la pena calcularlos. */
    get showsLive() {
        return this._live.isOpen;
    }

    /** La de diagnóstico está abierta. */
    get showsDiagnostics() {
        return this._diagnostics.isOpen;
    }

    /** Se llama en cada cuadro. */
    showShape() {
        if (!this.showsLive) return;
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
        this._tour.clearLayers(except);
    }

    /**
     * Deja las opciones como las pide un paso de un recorrido.
     * @param {import('./tours.js').TourStep} step
     */
    arrange(step) {
        this._tour.arrange(step);
        this._tabs.show(step.topic);
    }

    /** Al terminar un recorrido, vuelve a como estaba lo que él cambió. Lo que se tocó a mano queda como se lo dejó. */
    restore() {
        this._tour.restore();
    }

    /** En el celular, esconde o muestra la hoja con las opciones. @param {boolean} on */
    collapse(on) {
        this._tabs.collapse(on);
    }

    /** Ver collapse(). */
    get isCollapsed() {
        return this._tabs.isCollapsed;
    }

    /** Cuántas caras tiene la cinta. */
    showRibbon() {
        const {shape, halfTurns, ribbonPlane} = this._view;
        if (shape !== RopeShape.RIBBON) return;
        const link = this._session.knot.components.length > 1;
        this._text(ElementId.RIBBON_SIDES, STRINGS.ribbon(halfTurns, ribbonPlane === RibbonPlane.CROSS, link));
    }

    /**
     * En los datos en vivo, por qué vuelta va la canica de una cuerda.
     * @param {number|null} travelled — lo que rodó, en lados; null si no hay
     * @param {number} component — de qué cuerda: la que se viaja, o la primera
     */
    showMarble(travelled, component) {
        const row = this._element(ElementId.LIVE_MARBLE), {halfTurns, ribbonPlane} = this._view;
        // Las otras formas no tienen lados que distinguir
        row.hidden = travelled === null || this._view.shape !== RopeShape.RIBBON;
        if (row.hidden) return;
        const laps = lapsToReturn(halfTurns),
            lap = Math.floor(travelled / this._session.knot.components[component].count);
        this._text(ElementId.LIVE_MARBLE, STRINGS.marble(lap % laps, laps, ribbonPlane === RibbonPlane.CROSS));
    }

    /** @param {boolean} on — se está viajando con la canica */
    showRiding(on) {
        this._element(ElementId.RIDE).checked = on;
        for (const id of [ElementId.RIDE_DISTANCE, ElementId.LOOK_AHEAD]) this._element(id).disabled = !on;
        this._element(ElementId.RIDE_NEXT).hidden = !on || this._session.knot.components.length < 2;
    }

    /** De viaje, se acercó o se alejó sin usar el control. @param {number} distance — en lados */
    setRideDistance(distance) {
        this._element(ElementId.RIDE_DISTANCE).value = String(distance);
        this._setView('rideDistance', distance);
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
        const {checked} = this._element(ElementId.UNTANGLE), {hidden} = this._element(ElementId.HEIGHT_SCALE);
        // Se llama en cada cuadro, y casi nunca cambia
        if (checked === on && hidden === !on) return;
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
        for (const [group, option] of VIEW_CHOICES) {
            this._bindChoice(group, view[option], (v) => {
                this._tour.keep(group);
                this._setView(option, v);
            });
        }
        this._bindSeveral(OptionGroup.ROTATION_AXIS, view.rotationAxis, (v) => this._setView('rotationAxis', v));
        this._enableControls();

        // No se guarda: al volver, lo primero es ver el nudo
        this._bindCheck(ElementId.RIDE, view.riding, (v) => {
            view.riding = v;
            if (v) this.collapse(true);
        });
        this._bindCheck(ElementId.UNTANGLE, session.untangler !== null, (v) => session.setUntangling(v));
        this._bindCheck(ElementId.FOUR, session.four !== null, (v) => session.setFour(v));
        this._bindNumber(ElementId.FOUR_ANGLE, 0, (degrees) => {
            session.fourAngle = degrees * DEGREE;
            // Mover el control a mano lo frena: si no, se escaparía del puntero
            view.fourPlay = this._element(ElementId.FOUR_PLAY).checked = false;
        });
        this._bindChoice(OptionGroup.REPULSION, session.repulsion, (v) => {
            session.repulsion = v;
            this._tour.keep(OptionGroup.REPULSION);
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
        if (!this._tour.arranging) rememberSetting(name, value);
    }

    /** Apaga los controles que no harían nada: sin paredes, por ejemplo, no hay diagramas que marcar. */
    _enableControls() {
        const {walls, moves, seifert, autoRotate, waving, gravity, live, marble, orientation, diagnostics} = this._view;
        for (const id of WALL_CONTROLS) this._element(id).disabled = !walls;
        for (const option of optionsOf(this._document, OptionGroup.CROSSING_ACTION)) option.disabled = !walls;
        this._live.show(live);
        this._diagnostics.show(diagnostics);
        this._element(ElementId.HOLD_MOVES).disabled = !walls || !moves;
        this._element(ElementId.SEIFERT_OPACITY).disabled = !seifert;
        this._element(ElementId.ROTATION_SPEED).disabled = !autoRotate;
        for (const id of WAVE_CONTROLS) this._element(id).disabled = !waving;
        this._element(ElementId.GRAVITY_STRENGTH).disabled = !gravity;
        for (const id of [ElementId.MARBLE_SPEED, ElementId.MARBLE_TRAIL, ElementId.RIDE]) {
            this._element(id).disabled = !marble;
        }
        if (!marble) this._view.riding = false;
        this._showLook();
        this._element(ElementId.ARROW_SIZE).disabled = !orientation;
    }

    /** Muestra las opciones de la forma y el color elegidos. Las que tienen todas quedan siempre en su lugar. */
    _showLook() {
        const {shape, coloring} = this._view, isRibbon = shape === RopeShape.RIBBON;
        // El ancho de la cinta va aparte del grosor: con el del tubo sería un hilo
        this._element(ElementId.RADIUS).closest('label').hidden = isRibbon;
        for (const id of [ElementId.RIBBON_WIDTH, ElementId.MARBLE_TRAIL]) {
            this._element(id).closest('label').hidden = !isRibbon;
        }
        this._element(ElementId.RIBBON_OPTIONS).hidden = !isRibbon;
        this._element(ElementId.BEADS_HINT).hidden = shape !== RopeShape.BEADS;
        this._element(ElementId.CURVATURE_SCALE).hidden = coloring !== RopeColoring.CURVATURE;
        this._text(ElementId.MARBLE_HINT, STRINGS.marbleHints[shape]);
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
            this._tour.keep(id);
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
     * Une un grupo de opciones, de las que se eligen una o varias.
     * @param {string} group — OptionGroup
     * @param {string} value — las elegidas al empezar, una letra cada una
     * @param {(value: string) => void} apply — recibe lo mismo, en el orden de la página
     */
    _bindSeveral(group, value, apply) {
        const options = optionsOf(this._document, group);
        for (const option of options) {
            option.checked = value.includes(option.value);
            option.addEventListener('change', () => {
                // La última no se puede sacar
                if (!options.some(({checked}) => checked)) option.checked = true;
                apply(options.filter(({checked}) => checked).map((chosen) => chosen.value).join(''));
            });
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
            this._tour.keep(id);
            apply(input.checked);
        });
    }

    /**
     * Atajos de teclado.
     * @param {KeyboardEvent} e
     */
    _onKey(e) {
        if (e.key === 'Escape' && this._view.riding && !this._document.querySelector('dialog[open], :popover-open')) {
            this._view.riding = false;
            return;
        }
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
        this._tour.keep(ElementId.RELAX_TOGGLE);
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
