/**
 * App — Une la sesión, el dibujo y la interfaz, y lleva el bucle de cuadros.
 */

import {curvatureScale} from '../core/geometry/curvature.js';
import {Tumble} from '../core/geometry/tumble.js';
import {axisVector} from '../core/geometry/vectors.js';
import {advance} from '../core/gradual.js';
import {FRAMES_PER_SECOND, Pacer} from '../core/pace.js';
import {Repulsion} from '../core/dynamics/relaxer.js';
import {Anomaly} from '../core/dynamics/strain.js';
import {originOf} from '../core/games/unknotting.js';
import {KnotRenderer} from '../render/knot-renderer.js';
import {OrbitCamera} from '../render/orbit-camera.js';
import {RideCamera} from '../render/ride-camera.js';
import {RopeShape} from '../render/rope-shape.js';
import {AXES, ProjectionRoom} from '../render/projection-room.js';
import {AlexanderDialog} from '../ui/alexander-dialog.js';
import {BenchmarkDialog} from '../ui/benchmark-dialog.js';
import {CelticDialog} from '../ui/celtic-dialog.js';
import {ControlPanel} from '../ui/control-panel.js';
import {CrossingButtons} from '../ui/crossing-buttons.js';
import {DiagnosticsPanel} from '../ui/diagnostics-panel.js';
import {DrawingDialog} from '../ui/drawing-dialog.js';
import {ExportDialog} from '../ui/export-dialog.js';
import {FloatingLabels} from '../ui/floating-labels.js';
import {knotText} from '../ui/knot-text.js';
import {PageOverlay} from '../ui/page-overlay.js';
import {CssClass, ElementId, findElement, Topic} from '../ui/page.js';
import {RopeButtons} from '../ui/rope-buttons.js';
import {savedSettings} from '../ui/settings.js';
import {STRINGS} from '../ui/strings.js';
import {chooseTheme, paintBar, readTheme, watchTheme} from '../ui/theme.js';
import {TourGuide} from '../ui/tour-guide.js';
import {step as tourStep, TourId} from '../ui/tours.js';
import {UnknottingCard} from '../ui/unknotting-card.js';
import {CrossingAction, DEFAULT_VIEW, RopeColoring, rotationVector, showsMarble} from '../ui/view-options.js';
import {Welcome} from '../ui/welcome.js';
import {Benchmark, BENCHMARK_FORMAT, BENCHMARK_VERSION} from './benchmark.js';
import {describeDevice} from './device.js';
import {Diagnostics} from './diagnostics.js';
import {DrawnScene} from './drawn-scene.js';
import {FourSurface} from './four-surface.js';
import {FramePart, FrameTimes} from './frame-times.js';
import {Phase} from './knot-modes.js';
import {KeyboardControls} from './keyboard-controls.js';
import {KnotSession} from './knot-session.js';
import {LiveSamples} from './live-samples.js';
import {MoveHistory} from './move-history.js';
import {KnotSurface} from './knot-surface.js';
import {Navigation} from './navigation.js';
import {PointerControls} from './pointer-controls.js';
import {RemoteRelaxation} from './remote-relaxation.js';
import {FRAME_BUDGET_MS, SimulationBudget} from './simulation-budget.js';

/** Ídem, para armar la malla de la superficie de Seifert. Acompañar a la cuerda lleva otro tanto. */
const SURFACE_BUDGET_MS = 2.5;
/** Cada cuánto se rehacen las medidas (polinomio y demás) mientras el nudo se mueve. */
const MEASURE_INTERVAL_MS = 500;
/** Lo que se calcula de esas medidas por cuadro: con muchos cruces llevan varios. */
const MEASURE_BUDGET_MS = 1;
/** Qué parte del tiempo se les da, como mucho: donde cuestan más, se hacen más espaciadas. */
const MEASURE_SHARE = 0.02;
/** Una máquina lenta da más pasos por cuadro para no quedarse atrás, hasta los de tantos cuadros de 1/60 s. */
const MAX_FRAMES = 3;
/** Tras una pestaña oculta el salto de tiempo no debe girar el nudo de golpe. */
const MAX_FRAME_MS = 100;
/** Cuánto se frena el nudo en cada movimiento de Reidemeister, si se pidió. */
const HOLD_MS = 1000;
const HIGHLIGHT_RADIUS = 2.2;
/** Con los números en equilibrio, pasos entre una vez y la siguiente que se los mira: con más se podrían perder. */
const NUMBERED_STEPS = 6;
/** Al buscar otro equilibrio, segundos entre una vez y la siguiente que cambian los números: más seguido, titilan. */
const SEARCH_INTERVAL = 0.1;
/** Pregunta al navegador si se pidió menos movimiento. */
const LESS_MOTION = '(prefers-reduced-motion: reduce)';
/** Desde qué opacidad de una pared se pueden tocar sus cruces: de canto quedarían amontonados. */
const CLEAR_FADE = 0.6;
/** Cuánto se acercan al fondo las cuerdas que no se señalan. */
const FADED = 0.75;
/** A qué parte de su velocidad va la canica cuando se viaja con ella: a la de siempre, las curvas marean. */
const RIDE_PACE = 0.4;
/** Cuánto dura un aviso. */
const NOTICE_MS = 5000;
/** Para la prueba de rendimiento: siempre como con los datos en vivo plegados, y sin borrar los del nudo de antes. */
const NO_CHARTS = Object.freeze({
    showsLive: false,
    restartShape() {
    }, addShape() {
    }, clearTwist() {
    }, addTwist() {
    }, showShape() {
    },
});
const PROBLEMS = Object.freeze(Object.values(Anomaly));

export class App {
    /** @param {Document} document */
    constructor(document) {
        this.session = new KnotSession();
        this.camera = new OrbitCamera();
        /** La que viaja con la canica. */
        this.ride = new RideCamera();
        this.ride.onZoom = (distance) => this.panel.setRideDistance(distance);
        this.room = new ProjectionRoom();
        this._tumble = new Tumble();
        /** Lo que ocupa el dibujo en la página, en píxeles. */
        this._stageSize = {width: 1, height: 1};
        this.wallLabels = new FloatingLabels(findElement(document, ElementId.WALL_LABELS), STRINGS.wall);
        this.moves = new MoveHistory();
        this.crossingButtons = new CrossingButtons(findElement(document, ElementId.CROSSING_BUTTONS),
            (place) => this._changeCrossing(place));
        this.ropeButtons = new RopeButtons(findElement(document, ElementId.ROPES), {
            label: STRINGS.removal.button, onPress: (index) => this._removeRope(index),
        });
        /** Para elegir por cuál van las ondas. */
        this.waveButtons = new RopeButtons(findElement(document, ElementId.WAVE_ROPES), {
            label: STRINGS.waveRope,
            onPress: (index) => {
                this.view.waveRope = this.session.ropes[index];
            },
        });
        /** Aviso en el lugar de la ayuda del teclado. @type {{text: string, until: number}|null} */
        this._notice = null;
        /** Lo que rodó la canica, en lados, y por qué cinta o qué forma. */
        this._marble = {travelled: 0, on: ''};
        /** El último que se mostró en el panel. */
        this._shownEntry = null;
        this.surface = new KnotSurface();
        this.fourSurface = new FourSurface();
        this.numberLabels = new FloatingLabels(findElement(document, ElementId.NUMBER_LABELS),
            ({value}) => String(value), CssClass.NUMBER);
        this.moveLabels = new FloatingLabels(findElement(document, ElementId.MOVE_LABELS),
            ({type, change}) => STRINGS.move(type, change), CssClass.MOVE);
        this.theme = readTheme(document);
        paintBar(document, this.theme.panelCss);
        this.renderer = new KnotRenderer(findElement(document, ElementId.STAGE));
        // Antes que el puntero: al apoyarlo, primero se suelta lo que tenga el teclado
        this.keyboard = new KeyboardControls(this.renderer.canvas, this.camera, this.session);
        this._keysHint = findElement(document, ElementId.KEYS_HINT);
        this.pointer = new PointerControls(this.renderer.canvas, this.camera, this.session);
        const {repulsion, ...view} = savedSettings();
        this.session.repulsion = repulsion;
        this.view = view;
        this.alexander = new AlexanderDialog(document);
        this.exporter = new ExportDialog(document);
        this.drawing = new DrawingDialog(document, (id) => this.load(id));
        this.celtic = new CelticDialog(document, (id) => this.load(id));
        this.panel = new ControlPanel(document, {
            session: this.session, view: this.view, theme: this.theme,
            onSelect: (id) => this.load(id),
            onRecenter: () => this._viewer.recenter(),
            onNextRope: () => this.ride.board((this.ride.component + 1) % this.session.knot.components.length),
            onDraw: () => this.drawing.open(this.session.entry.drawing ?? null),
            onCeltic: () => this.celtic.open(this.session.entry.pattern ?? null),
            onExport: () => this._export(),
            onExplain: () => this.alexander.show(this.session.studiedKnot, knotText(this.session.entry).name),
            onTheme: (choice) => {
                chooseTheme(document, choice);
                this._refreshTheme(document);
            },
        });
        this.samples = new LiveSamples(this.session, this.view, this.renderer, this.panel);
        this.diagnostics = new Diagnostics(this.session);
        this.diagnosticsPanel = new DiagnosticsPanel(document, {
            onReport: () => this.diagnostics.report(this._reportContext(document)),
            onSummary: () => this.diagnostics.summary(this._reportContext(document)),
        });
        this._times = new FrameTimes();
        /** La prueba de rendimiento en curso. @type {Benchmark|null} */
        this._benchmark = null;
        /** La que se ve. @type {import('./benchmark.js').BenchmarkScene|null} */
        this._shownScene = null;
        /** La relajación en otro hilo: va ahí casi siempre. */
        this.remote = new RemoteRelaxation();
        this.benchmarkDialog = new BenchmarkDialog(document, {
            seconds: Benchmark.seconds, onStart: () => this._startBenchmark(document),
            onStop: () => this._endBenchmark(),
        });
        // Con la página tapada no hay cuadros que medir
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden || !this._benchmark) return;
            this._endBenchmark();
            this.benchmarkDialog.interrupt();
        });
        watchTheme(document, () => this._refreshTheme(document));
        this.overlay = new PageOverlay(document, {
            onOpen: (page, section) => this.navigation.open(page, section),
            onKnot: (id) => this.navigation.showKnot(id || this.session.entry.id),
            onClose: () => this.navigation.close(),
        });
        this.navigation = new Navigation(document.defaultView, {
            currentId: () => this.session.entry?.id ?? null, load: (id) => this.load(id),
            show: (page, section) => this.overlay.show(page, section), hide: () => this.overlay.hide(),
            isOpen: () => this.overlay.isOpen,
        });
        this.tour = new TourGuide(document, {
            onStep: (step, fresh) => {
                this.unknotting.end();
                this._showStep(step, fresh);
            },
            onEnd: () => this._restoreOptions(),
        });
        this.unknotting = new UnknottingCard(document, {
            onLevel: (id) => {
                this.tour.end();
                this._showStep(tourStep(id, Topic.DIAGRAMS, [ElementId.CHANGE_CROSSINGS]), true);
            },
            onEnd: () => this._restoreOptions(),
        });
        this.welcome = new Welcome(document, {
            onTour: () => this.tour.start(TourId.TREFOIL), onClose: () => this.panel.collapse(false),
        });
        this._drawnKnot = null;
        this._scene = new DrawnScene();
        this._lastFrame = null;
        /** Los pasos de la relajación que tocan en cada cuadro. */
        this._pacer = new Pacer();
        this._budget = new SimulationBudget();
        /** Los que se dieron en el último. */
        this._stepsGiven = 0;
        this._heldUntil = -Infinity;
        /** Segundos desde que los números cambiaron por última vez, mientras buscan otro equilibrio. */
        this._searchTime = 0;
        this._lessMotion = document.defaultView.matchMedia(LESS_MOTION);
        this._lastMeasure = -Infinity;
        /** Milisegundos entre una y otra, mientras se mueve. */
        this._measureEvery = MEASURE_INTERVAL_MS;
        this._measured = false;
        /** Las medidas que se están calculando, y de qué nudo; null si no hay. */
        this._measuring = null;
        this._frame = (time) => this._onFrame(time);
    }

    start() {
        this.navigation.follow();
        // En el celular, el cartel ocupa el lugar de la hoja
        if (this.welcome.greet()) this.panel.collapse(true);
        requestAnimationFrame(this._frame);
    }

    /** La cámara con que se mira: la que viaja con la canica, o la que gira alrededor del nudo. */
    get _viewer() {
        return this.view.riding ? this.ride : this.camera;
    }

    /**
     * Cambia el nudo en pantalla.
     * @param {string} id — de findEntry()
     */
    load(id) {
        // Lo primero es ver cuál es
        this.view.riding = false;
        this.ride.component = 0;
        this.session.load(id);
        this.room.forgetNumbers();
        this.pointer.reset();
        this.keyboard.forget();
        this._heldUntil = -Infinity;
        this.camera.aspect = this.renderer.resize();
        this.camera.recenter();
        this.room.measure(this.session.knot, this.session.shapeFloors.crossings === 0);
        this._fitView(true);
        this._restartHistory();
        this._showEntry(id);
    }

    /** Lo que se cuenta y se grafica es de otro nudo: empieza de nuevo. */
    _restartHistory() {
        this.moves.clear();
        this.samples.restart();
    }

    /**
     * Muestra qué nudo es el de ahora, y avisa a quienes lo siguen.
     * @param {string} tourId — con qué id lo conoce un recorrido
     */
    _showEntry(tourId) {
        const {entry} = this.session;
        this._shownEntry = entry;
        this._forgetMeasure();
        this.panel.showEntry(entry);
        this.navigation.update();
        this.tour.knotChanged(tourId);
        this.unknotting.knotChanged(entry);
    }

    /** El nudo pasó a ser otro sin cargarlo: se cambió un cruce, o ahora se sabe mejor cuál es. */
    _showChangedEntry() {
        const {session} = this, {entry} = session;
        this.room.measure(session.restingKnot, session.shapeFloors.crossings === 0, this.room.size);
        if (entry.changes !== this._shownEntry.changes) this._restartHistory();
        else this.panel.showShapeFloors(session.shapeFloors);
        this._showEntry(originOf(entry).id);
    }

    /** Los botones de los cruces, en las paredes que se ven bien. */
    _showCrossings() {
        const {session, view, room, camera} = this;
        const shown = view.walls && view.changeCrossings && !view.riding && session.graspable
            && session.grabbedVertex === null;
        this.crossingButtons.show(!shown ? [] : room.walls.filter(({fade}) => fade >= CLEAR_FADE).flatMap((wall) => (
            wall.diagram.crossings.map((crossing) => ({
                ...camera.project(room.wallPoint(wall, session.knot, crossing.over)), wall: wall.axis, crossing,
            })))), view.crossingAction);
    }

    /**
     * Cambia el cruce, o une sus hebras, según lo elegido.
     * @param {import('../ui/crossing-buttons.js').CrossingPlace} place
     */
    _changeCrossing({wall, crossing}) {
        const {session, view: {crossingAction: action}} = this, {axis, side} = this.room.walls[wall];
        const direction = axisVector(axis, side), passes = action === CrossingAction.PASS;
        const done = passes ? session.changeCrossing(direction, crossing)
            : session.joinCrossing(direction, crossing, action);
        this._notify(done ? null : passes ? STRINGS.changed.refused : STRINGS.changed.notJoined);
    }

    /** Un botón por cuerda, si hay más de una: para quitarla, y para que lleve las ondas. */
    _showRopes() {
        const {session, theme, view} = this, {length} = session.knot.components;
        const colors = length < 2 ? [] : session.ropes.map((rope) => theme.strandsCss[rope % theme.strandsCss.length]);
        this.ropeButtons.show(session.graspable ? colors : []);
        this.waveButtons.show(view.waving && view.waveSingle ? colors : [], this._waveRope);
    }

    /** La cuerda por la que van las ondas, si van por una sola: la elegida, o la primera si ya no está. */
    get _waveRope() {
        return Math.max(0, this.session.ropes.indexOf(this.view.waveRope));
    }

    /** @param {number} index */
    _removeRope(index) {
        this._notify(this.session.removeRope(index) ? null : STRINGS.removal.refused);
    }

    /** Un aviso por unos segundos; null: ninguno. @param {string|null} text */
    _notify(text) {
        this._notice = text === null ? null : {text, until: performance.now() + NOTICE_MS};
    }

    /** RGB 0..1 por cuerda: el que tenía al cargarla. Si se señala el botón de una, las demás se apagan. */
    _ropeColors() {
        const {theme: {strands, background}} = this, pointed = this.ropeButtons.pointed ?? this.waveButtons.pointed;
        return this.session.ropes.map((rope, k) => {
            const color = strands[rope % strands.length];
            return pointed === null || pointed === k ? color
                : color.map((v, c) => v + FADED * (background[c] - v));
        });
    }

    /** Terminó un recorrido o el desafío. */
    _restoreOptions() {
        this.panel.restore();
        this.panel.collapse(false);
    }

    /**
     * Un paso de un recorrido, o un nivel del desafío. Si sigue con el mismo nudo, conserva su forma.
     * @param {import('../ui/tours.js').TourStep} step
     * @param {boolean} fresh — cargarlo aunque sea el mismo
     */
    _showStep(step, fresh) {
        const loads = fresh || this.session.entry.id !== step.knot;
        this.welcome.close();
        this.panel.clearLayers(loads ? [] : step.layers);
        if (loads) this.load(step.knot);
        this.panel.arrange(step);
        this.panel.collapse(true);
    }

    /**
     * Vuelve a leer los colores del tema.
     * @param {Document} document
     */
    _refreshTheme(document) {
        this.theme = readTheme(document);
        paintBar(document, this.theme.panelCss);
        this.panel.showTheme(this.theme);
    }

    /**
     * Un cuadro: simula, gira, dibuja si algo cambió y pide el siguiente.
     * @param {number} time — milisegundos, de requestAnimationFrame
     */
    _onFrame(time) {
        const times = this._times;
        const {parts} = times, elapsed = time - (this._lastFrame ?? time),
            seconds = Math.min(elapsed, MAX_FRAME_MS) / 1000;
        const frames = Math.min(MAX_FRAMES, seconds * FRAMES_PER_SECOND);
        this._lastFrame = time;
        this._budget.add({
            interval: elapsed, busy: Object.values(parts).reduce((sum, ms) => sum + ms, 0),
            simulation: parts[FramePart.SIMULATION], steps: this._stepsGiven,
        });
        this._stepsGiven = 0;
        times.start();
        const {session, camera, view} = this;
        // Con la ventana abierta queda todo quieto, como estaba. Antes hay que haberlo dibujado una vez
        if (this.overlay.isOpen && this._drawnKnot === session.knot) {
            this.remote.stop();
            requestAnimationFrame(this._frame);
            return;
        }

        // Con la cuerda en la mano no se frena: tiene que seguir al puntero
        const isFree = !session.changing && view.walls && session.grabbedVertex === null;
        const searching = isFree && this._searchNumbers(seconds);
        const held = searching || (isFree && view.moves && view.holdMoves && time < this._heldUntil);
        session.adjustRope({
            diameter: 2 * this._reach, repulsionStrength: view.repulsionStrength,
            inertia: view.inertia, gravity: view.gravityStrength, waveAmplitude: view.waving ? view.waveAmplitude : 0,
            waveLength: view.waveLength, wavePeriod: view.wavePeriod, wavePulses: view.wavePulses,
            waveOnly: view.waveSingle ? this._waveRope : null,
        });
        if (session.pinning !== view.pinning) session.pinning = view.pinning;
        const active = session.active;
        if (active && !held) {
            times.mark(FramePart.REST);
            const before = session.steps;
            this._simulate(frames);
            this._stepsGiven = Math.max(0, session.steps - before);
            times.mark(FramePart.SIMULATION);
        } else {
            this._pacer.forget();
            this.remote.stop();
        }
        if (view.autoRotate && !held && session.grabbedVertex === null) {
            const axis = rotationVector(view.rotationAxis), angle = view.rotationSpeed * seconds;
            session.rotate(view.tumbling ? this._tumble.turn(axis, angle) : axis, angle);
        }

        if (session.four && view.fourPlay && !held) {
            session.fourAngle = (session.fourAngle + view.fourSpeed * seconds) % (2 * Math.PI);
        }
        if (session.entry !== this._shownEntry) this._showChangedEntry();
        this.panel.showFour(session.four !== null, session.fourAngle);
        this.panel.showUntangling(session.untangler !== null);
        this.panel.showLayers();
        this._showKeys();
        if (session.knot !== this._drawnKnot) {
            this._drawnKnot = session.knot;
            this.renderer.setKnot(session.knot);
            this._marble.travelled = 0;
            this.pointer.forgetHover();
            this.keyboard.forget();
            // Puede tener menos cuerdas
            this.ride.board(this.ride.component % session.knot.components.length);
        }
        this._changeViewer();

        const travelled = this._rollMarble(seconds);
        this.panel.showRibbon();
        this.panel.showMarble(travelled, view.riding ? this.ride.component : 0);
        this.panel.showRiding(view.riding);
        this.renderer.resolution = this._benchmark?.resolution ?? 1;
        camera.aspect = this.ride.aspect = this.renderer.resize();
        // Acá no cuesta nada: resize() acaba de leerlo, y más adelante obligaría a acomodar la página de nuevo
        const {clientWidth: width, clientHeight: height} = this.renderer.canvas;
        this._stageSize = {width, height};
        this._fitView(false, frames);
        this._updateSurface();
        const isDrawn = this._draw(travelled, seconds);
        this._showWallLabels();
        this._showNumbers();
        this._showCrossings();
        this._showRopes();
        this._showMoves(time, isDrawn);

        this._report(time, active, searching ? Phase.SEARCHING : held && (active || session.four) ? Phase.HELD : null);
        times.mark(FramePart.REST);
        if (this._benchmark) this._followBenchmark(time, active);
        requestAnimationFrame(this._frame);
    }

    /**
     * Avanza lo que toca en un cuadro, acá o en el otro hilo.
     * @param {number} frames — cuántos cuadros de 1/60 s vale
     */
    _simulate(frames) {
        const {session, remote, view: {stepsPerFrame, moves, holdMoves}, _pacer: pacer} = this;
        // Si hay que frenarlo en cada movimiento de Reidemeister, o seguir los números, no puede ir por su cuenta
        const mayLeave = session.canLeave && !(moves && holdMoves) && !this._isNumbered
            && (this._shownScene?.threaded ?? true);
        if (!mayLeave) remote.stop();
        else if (remote.advance(session, stepsPerFrame, frames)) {
            pacer.forget();
            return;
        }
        const steps = pacer.due(stepsPerFrame * frames), deadline = performance.now() + this._budget.ms;
        const parts = !this._isNumbered ? 1 : Math.max(1, Math.ceil(steps / NUMBERED_STEPS));
        for (let left = parts; left > 0; left--) {
            // Repartidos parejo, sin pasarse del total
            session.advance(Math.floor(steps * (parts - left + 1) / parts) - Math.floor(steps * (parts - left) / parts),
                deadline, {frames: frames / parts});
            if (left > 1 && this._modulus !== null) this.room.followNumbers(session.knot, this._modulus);
            if (performance.now() >= deadline) break;
        }
    }

    /** El N de los números de las paredes; null si no se los pidió, o no se pueden mostrar. */
    get _modulus() {
        const {session, view} = this, modulus = view.walls && view.balancedNumbers ? session.modulus : null;
        return modulus === null || !Number.isFinite(modulus) ? null : modulus;
    }

    /** Hay números que tienen que seguir al nudo. Con N = 1, solo si quedaron de antes de cambiar un cruce. */
    get _isNumbered() {
        const modulus = this._modulus;
        return modulus !== null && (modulus > 1 || this.room.hasNumbers);
    }

    /**
     * Después de cambiar un cruce, sigue buscando otro equilibrio para los números.
     * @param {number} seconds — desde el cuadro anterior
     * @returns {boolean} si todavía busca: el nudo lo espera
     */
    _searchNumbers(seconds) {
        const {room} = this;
        if (this._modulus === null || !room.isSearching) {
            this._searchTime = 0;
            return false;
        }
        this._searchTime += seconds;
        if (this._lessMotion.matches) this._searchTime = Infinity;
        if (this._searchTime < SEARCH_INTERVAL) return true;
        room.searchNumbers(this._searchTime);
        this._searchTime = 0;
        // Las paredes cambian aunque el nudo esté quieto
        this._scene.forget();
        return true;
    }

    // ─── Prueba de rendimiento ────────────────────────────────────────────

    /** Aparta todo lo que se estaba viendo y empieza por la primera escena. @param {Document} document */
    _startBenchmark(document) {
        this._endBenchmark();
        const {view, camera, session, room, moves, samples, diagnostics, _heldUntil: heldUntil} = this;
        const options = {...view}, eye = {...camera}, bringBack = session.setAside();
        const place = {...room}, isCollapsed = this.panel.isCollapsed;
        // Los de verdad quedan esperando: no tienen que enterarse
        this.moves = new MoveHistory();
        this.samples = new LiveSamples(session, view, this.renderer, NO_CHARTS);
        this.diagnostics = new Diagnostics(session);
        this.panel.collapse(true);
        this._device = describeDevice(document.defaultView, this.renderer);
        const light = keepScreenOn(document);
        this._benchmark = new Benchmark({stepsPerFrame: DEFAULT_VIEW.stepsPerFrame, budget: FRAME_BUDGET_MS});
        // Desde ahora, para que ya esté cargado cuando le toque
        this.remote.load();
        this._putBack = () => {
            this._shownScene = null;
            Object.assign(view, options);
            Object.assign(camera, eye);
            Object.assign(room, place);
            room.forgetMoves();
            room.forgetNumbers();
            bringBack();
            Object.assign(this, {moves, samples, diagnostics, _heldUntil: heldUntil, _shownEntry: session.entry});
            this.panel.collapse(isCollapsed);
            this._forgetMeasure();
            this._scene.forget();
            light();
        };
        this._showScene();
    }

    /** Vuelve a lo que se estaba viendo, tal como estaba. */
    _endBenchmark() {
        if (!this._benchmark) return;
        this._benchmark = null;
        this._putBack();
    }

    /** Pone la escena que toca, siempre con las mismas opciones: las elegidas no cuentan. */
    _showScene() {
        const {session, view, camera, _benchmark: {scene}} = this;
        this._shownScene = scene;
        Object.assign(view, DEFAULT_VIEW, scene.view);
        session.load(scene.knot);
        session.repulsion = Repulsion.NEAR;
        session.relaxing = scene.relaxing;
        // El panel sigue mostrando el de antes: es el que vuelve
        this._shownEntry = session.entry;
        this._heldUntil = -Infinity;
        camera.aspect = this.renderer.resize();
        camera.recenter();
        this.room.measure(session.knot, session.shapeFloors.crossings === 0);
        this._fitView(true);
        this._forgetMeasure();
    }

    /**
     * Le cuenta a la prueba cómo fue el cuadro, y pasa a la escena que sigue o termina.
     * @param {number} time — milisegundos, del cuadro
     * @param {boolean} active — en este cuadro se simuló
     */
    _followBenchmark(time, active) {
        const {_benchmark: benchmark, session: {steps}} = this;
        benchmark.add({
            time, parts: this._times.parts, steps, active, budget: this._budget.ms,
            remote: this._shownScene.threaded && this.remote.isEnabled ? this.remote.busy : null,
        });
        const {scene, progress, results} = benchmark;
        if (scene) {
            this.benchmarkDialog.showProgress(scene.id, progress);
            if (scene !== this._shownScene) this._showScene();
            return;
        }
        this._endBenchmark();
        this._device.then((device) => this.benchmarkDialog.showReport({
            format: BENCHMARK_FORMAT, version: BENCHMARK_VERSION, about: STRINGS.benchmark.about,
            date: new Date().toISOString(), device, refresh: 1000 / results[0].interval.median, scenes: results,
        }));
    }

    /** Al empezar o terminar el viaje, el puntero y el teclado pasan a mover la otra cámara. */
    _changeViewer() {
        const {_viewer: viewer, pointer, keyboard, view} = this;
        Object.assign(this.ride, {lookAhead: view.lookAhead, distance: view.rideDistance});
        if (pointer.camera === viewer) return;
        pointer.reset();
        keyboard.forget();
        pointer.camera = keyboard.camera = viewer;
        this.ride.restart();
        this.ride.recenter();
        // Este dibujo no se parece al último, aunque el nudo esté igual
        this._scene.forget();
    }

    /**
     * Dibuja, si algo es distinto del último dibujo. Durante el viaje, siempre lo es.
     * @param {number|null} travelled — de _rollMarble()
     * @param {number} seconds — desde el cuadro anterior
     * @returns {boolean} si dibujó
     */
    _draw(travelled, seconds) {
        const {session, _viewer: camera, view, room, renderer, surface, _times: times} = this,
            style = this._style(travelled);
        const {width, height} = renderer.canvas;
        // La escala de color sale de las posiciones, o de la altura, que cambia con los pasos
        if (!view.riding && !this._scene.changes(session.knot, {
            style, view: {...view}, camera: camera.viewProjection, width, height, losses: renderer.losses,
            room: room.halfSize, floor: session.floor, changing: session.changing, steps: session.steps,
            surface: surface.changes,
        })) return false;
        const colored = {...style, scale: this._colorScale()};
        // Va sobre la cuerda como está en este cuadro
        if (view.riding) this.ride.follow(renderer.prepare(colored), view.shape, this._reach, travelled, seconds);
        times.mark(FramePart.REST);
        // Una hebra que atraviesa a otra no es un movimiento de Reidemeister
        if (view.walls) room.update(session.knot, camera, {
            ...view, moves: view.moves && !session.changing, modulus: this._modulus,
            passing: view.balancedNumbers && session.changing,
            // Los números también son colores
            colorArcs: view.colorArcs && !view.balancedNumbers,
        });
        else if (session.floor !== null) room.showFloor(camera);
        else room.forgetMoves();
        if (!view.walls) room.forgetNumbers();
        times.mark(FramePart.WALLS);
        renderer.render(camera, colored,
            view.walls || session.floor !== null ? room : null, this._shownSurface());
        times.mark(FramePart.DRAWING);
        if (this._benchmark?.isProbing) {
            renderer.finish();
            times.mark(FramePart.GPU);
        }
        return true;
    }

    /**
     * Cómo se dibuja, sin la escala de color.
     * @param {number|null} travelled — de _rollMarble()
     */
    _style(travelled) {
        const {session, view} = this;
        return {
            radius: view.radius, opacity: view.ropeOpacity, colorAlong: view.coloring === RopeColoring.ALONG,
            colors: this._ropeColors(), arcColors: this.theme.arcs,
            seifertColors: this.theme.seifert, seifertOpacity: view.seifertOpacity,
            signColors: this.theme.signs, arrow: this.theme.arrow, background: this.theme.background,
            beads: view.shape === RopeShape.BEADS, ribbon: this._ribbon(), travelled,
            inside: this._inside(), closeUp: view.riding, marble: this.theme.marble, trail: view.marbleTrail,
            orientation: view.orientation, arrowSize: view.arrowSize,
            paintedArrow: this.theme.paintedArrow,
            pins: session.graspable ? [...session.pins] : [],
            wall: this.theme.wall, grid: this.theme.grid,
            // Sin las paredes, lo que puede quedar es el piso, que va entero
            wallOpacity: view.walls ? view.wallOpacity : 1,
            diagram: view.plainDiagrams ? this.theme.diagram : null,
            highlight: this._highlight(),
        };
    }

    /** Radio de la cuerda, o medio ancho de la cinta, en lados. */
    get _reach() {
        const {shape, ribbonWidth, radius} = this.view;
        return shape === RopeShape.RIBBON ? ribbonWidth / 2 : radius;
    }

    /** Desde adentro de qué cuerda se mira; null si es desde afuera. */
    _inside() {
        const {view: {riding, shape, radius}, ride: {component, distance}} = this;
        // Tan cerca, la canica taparía todo
        return riding && shape === RopeShape.TUBE ? {component, first: distance < radius} : null;
    }

    /** La cinta que se dibuja en lugar de la cuerda; null si no se pidió. */
    _ribbon() {
        const {shape, ribbonWidth: width, halfTurns, ribbonPlane: plane} = this.view;
        return shape === RopeShape.RIBBON ? {width, halfTurns, plane, passing: !this.session.graspable} : null;
    }

    /**
     * Hace rodar la canica. Con otros medios giros empieza de nuevo: lo pintado era de otra cinta.
     * @param {number} seconds — desde el cuadro anterior
     * @returns {number|null} lo que rodó, en lados; null si no hay
     */
    _rollMarble(seconds) {
        const {shape, marbleSpeed, halfTurns, ribbonPlane, riding} = this.view;
        const on = shape === RopeShape.RIBBON ? `${ribbonPlane} ${halfTurns}` : shape, shown = showsMarble(this.view);
        if (!shown || this._marble.on !== on) this._marble = {travelled: 0, on};
        if (!shown) return null;
        this._marble.travelled += (riding ? RIDE_PACE : 1) * marbleSpeed * seconds;
        return this._marble.travelled;
    }

    /** Abre la ventana para exportar lo que se ve. */
    _export() {
        const ribbon = this._ribbon(), {knot, entry} = this.session;
        if (ribbon) ribbon.twists = this.renderer.ribbonTwists ?? undefined;
        this.exporter.open(knot, this.view.radius, knotText(entry).name, ribbon);
    }

    /** Colores según la altura en 4D, que es lo que se está mostrando al desatar, o según la curvatura. */
    _colorScale() {
        const {session: {knot, untangler}, theme, view} = this;
        if (untangler) return {values: untangler.heights, colors: theme.heights};
        return view.coloring === RopeColoring.CURVATURE ? {
            values: curvatureScale(knot),
            colors: theme.curvatures
        } : null;
    }

    /** Pone al día la superficie, si se pidió. */
    _updateSurface() {
        const {session, surface, view} = this;
        if (view.seifert) surface.update(session.studiedKnot, session.frame, performance.now() + SURFACE_BUDGET_MS);
        else surface.forget();
        this.panel.showSurface(surface.shape, session.genusBound);
    }

    /** La superficie para dibujar; null si no se pidió. */
    _shownSurface() {
        if (!this.view.seifert) return null;
        const {surface: resting} = this.surface, {four, frame} = this.session;
        return {surface: four ? this.fourSurface.at(resting, four) : resting, frame};
    }

    /**
     * Pone la habitación y la cámara. Son siempre las mismas para cada nudo: si siguieran su forma, no se sabría si
     * cambia el nudo o el lugar. Solo en 4D, si hace falta, se agrandan.
     * @param {boolean} [immediate] — sin acercarse de a poco
     * @param {number} [frames] — cuántos cuadros de 1/60 s pasaron
     */
    _fitView(immediate = false, frames = 1) {
        const {session, room, view} = this, flat = session.graspable || session.changing;
        const stands = view.gravity && flat;
        room.fit(flat ? 0 : session.four?.radius ?? session.knot.radius(), immediate, frames);
        session.bounds = room.halfSize;
        session.floor = stands ? -room.halfSize : null;
        // Con la cuerda en la mano, mover la cámara cambiaría el punto que se arrastra
        if (session.grabbedVertex !== null) return;
        this.camera.follow(room.viewRadius(view.walls || stands), immediate, frames);
    }

    _showWallLabels() {
        // De viaje, pueden quedar atrás
        const walls = this.view.walls && !this.view.riding ? this.room.walls : [];
        this.wallLabels.show(walls.map((wall) => ({
            ...this.camera.project(this.room.labelPoint(wall)),
            onWall: this._onWall(wall),
            axis: AXES[wall.axis], crossings: wall.diagram.crossings.length, opacity: wall.fade,
            uncolored: this.view.colorArcs && !this.view.balancedNumbers && !wall.coloring,
            // Mientras busca, el que usa: puede ser todavía el de antes de cambiar el cruce
            modulus: !this.view.balancedNumbers ? null
                : wall.numbers?.broken ? wall.numbers.modulus : this.session.modulus,
            broken: wall.numbers?.broken ?? 0, gaveUp: wall.numbers?.gaveUp ?? false,
            signSum: wall.signs?.sum ?? null, linked: this.session.knot.components.length > 1,
        })));
    }

    /**
     * Cómo se escribe sobre una pared.
     * @param {import('../render/projection-room.js').ProjectionRoom['walls'][number]} wall
     * @returns {import('../ui/floating-labels.js').WallPlace|null}
     */
    _onWall(wall) {
        const sheet = this.room.labelSheet(wall, this.camera), matrix = this.camera.flatten(sheet, this._stageSize);
        return matrix && {matrix, fromRight: sheet.fromRight, fromBottom: sheet.fromBottom};
    }

    /** El número de cada arco de las paredes que se ven bien. */
    _showNumbers() {
        const {room, view, camera, session: {knot}} = this;
        const walls = view.walls && !view.riding ? room.walls.filter(({numbers, fade}) => numbers && fade > 0) : [];
        this.numberLabels.show(walls.flatMap((wall) => room.numberPoints(wall, knot)
            .map(({value, point}) => ({...camera.project(point), value, opacity: wall.fade}))));
    }

    /**
     * Marca los movimientos de Reidemeister y, si se pidió, frena el nudo.
     * @param {number} time — milisegundos, del cuadro
     * @param {boolean} isDrawn — en este cuadro se rehicieron las paredes; si no, sus movimientos ya se contaron
     */
    _showMoves(time, isDrawn) {
        const {view, room, moves, camera} = this, shown = view.walls && view.moves;
        if (!view.moves) moves.clear();
        if (shown && isDrawn) {
            for (const wall of room.walls) {
                moves.add(wall.axis, wall.moves, time);
                // Lo que no se ve, porque la pared está de canto o no se identificó, no frena
                if (wall.fade > 0 && wall.moves.some((move) => move.type !== null)) this._heldUntil = time + HOLD_MS;
            }
        }
        this.moveLabels.show(!shown || view.riding ? [] : moves.recent(time).map(({type, change, at, axis, age}) => ({
            ...camera.project(room.wallPoint(room.walls[axis], this.session.knot, at)),
            // Entero la primera mitad y después se apaga
            type, change, opacity: room.walls[axis].fade * Math.min(1, 2 * (1 - age)),
        })));
        this.panel.showMoves(moves.counts);
    }

    /** Qué hacen las teclas. Se escribe solo si cambia: los lectores de pantalla lo leen cada vez. */
    _showKeys() {
        if (this._notice && performance.now() > this._notice.until) this._notice = null;
        const text = this._notice?.text ?? STRINGS.keys[this.keyboard.mode] ?? '';
        if (this._keysHint.textContent !== text) this._keysHint.textContent = text;
    }

    _highlight() {
        const vertex = this.session.grabbedVertex ?? this.pointer.hoveredVertex ?? this.keyboard.vertex;
        if (vertex === null) return null;
        const p = this.session.knot.positions;
        return {point: [p[3 * vertex], p[3 * vertex + 1], p[3 * vertex + 2]], radius: HIGHLIGHT_RADIUS};
    }

    /**
     * Lo que hay que saber para entender un informe de diagnóstico, además de lo que hizo la cuerda.
     * @param {Document} document
     */
    _reportContext({defaultView: {navigator, devicePixelRatio}}) {
        const {width, height} = this.renderer.canvas, {about, fields} = STRINGS.diagnostics;
        return {
            about, legend: fields, view: {...this.view}, frame: [...this.session.frame],
            browser: {userAgent: navigator.userAgent, pixelRatio: devicePixelRatio, canvas: [width, height]},
        };
    }

    /**
     * Medidas cada tanto mientras algo se mueve, y una última al detenerse.
     * @param {number} time — milisegundos, del cuadro
     * @param {boolean} active — en este cuadro se simuló
     * @param {string|null} heldPhase — Phase, si está frenado; si no, null
     */
    _report(time, active, heldPhase) {
        this.panel.showPhase(heldPhase ?? this.session.phase, this.session.steps);
        this.samples.update(time);
        this._times.mark(FramePart.REST);
        this.diagnostics.update(time, this._times.parts);
        const {sample, events} = this.diagnostics;
        if (this.panel.showsDiagnostics) this.diagnosticsPanel.update(time, {sample, events, problems: PROBLEMS});
        if (active) this._measured = false;
        this._measure(time);
    }

    /** Las medidas a medio hacer, las de antes y el tiempo para simular son de otro nudo: empiezan de nuevo. */
    _forgetMeasure() {
        this._measuring = null;
        this._lastMeasure = -Infinity;
        this._measured = false;
        this._budget.reset();
    }

    /** @param {number} time — milisegundos, del cuadro */
    _measure(time) {
        const {session} = this;
        if (this._measuring && this._measuring.knot !== session.studiedKnot) this._forgetMeasure();
        if (!this._measuring) {
            if (this._measured || (session.active && time - this._lastMeasure < this._measureEvery)) return;
            this._lastMeasure = time;
            this._measured = !session.active;
            session.identifyAgain();
            this._measuring = {knot: session.studiedKnot, work: session.gradualMeasure(), cost: 0};
        }
        const start = performance.now(), measures = advance(this._measuring.work, start + MEASURE_BUDGET_MS);
        this._measuring.cost += performance.now() - start;
        if (!measures) return;
        this._measureEvery = Math.max(MEASURE_INTERVAL_MS, this._measuring.cost / MEASURE_SHARE);
        this._measuring = null;
        if (!measures.intact && !measures.untangling) this.diagnostics.reportBroken();
        this.panel.showMeasures(measures);
    }
}

/**
 * Pide que la pantalla no se apague sola: en un teléfono, suele hacerlo antes de que termine la prueba.
 * @param {Document} document
 * @returns {() => void} ya no hace falta
 */
function keepScreenOn({defaultView: {navigator}}) {
    // No todos los navegadores lo tienen, y con poca batería lo niegan
    const lock = navigator.wakeLock?.request('screen').catch(() => null);
    return () => lock?.then((held) => held?.release());
}
