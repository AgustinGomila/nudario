/**
 * App — Une la sesión, el dibujo y la interfaz, y lleva el bucle de cuadros.
 */

import {CATALOG} from '../core/knots/catalog.js';
import {KnotRenderer} from '../render/knot-renderer.js';
import {OrbitCamera} from '../render/orbit-camera.js';
import {AXES, ProjectionRoom} from '../render/projection-room.js';
import {AlexanderDialog} from '../ui/alexander-dialog.js';
import {ControlPanel} from '../ui/control-panel.js';
import {STRINGS} from '../ui/strings.js';
import {chooseTheme, readTheme} from '../ui/theme.js';
import {MoveLabels} from '../ui/move-labels.js';
import {WallLabels} from '../ui/wall-labels.js';
import {KnotSession} from './knot-session.js';
import {MoveHistory} from './move-history.js';
import {PointerControls} from './pointer-controls.js';

/** Tiempo por cuadro para simular: deja lugar para dibujar a 60 fps. */
const FRAME_BUDGET_MS = 9;
/** Cada cuánto se rehacen las medidas (polinomio y demás) mientras el nudo se mueve. */
const MEASURE_INTERVAL_MS = 500;
const AUTO_ROTATE_SPEED = 0.25;   // radianes por segundo
const HIGHLIGHT_RADIUS = 2.2;

export class App {
    /** @param {Document} document */
    constructor(document) {
        this.session = new KnotSession();
        this.camera = new OrbitCamera();
        this.room = new ProjectionRoom();
        this.wallLabels = new WallLabels(document.getElementById('wall-labels'));
        this.moves = new MoveHistory();
        this.moveLabels = new MoveLabels(document.getElementById('move-labels'));
        this.theme = readTheme(document);
        this.renderer = new KnotRenderer(document.getElementById('stage'));
        this.pointer = new PointerControls(this.renderer.canvas, this.camera, this.session);
        this.view = {
            radius: 0.36,
            walls: true,
            colorArcs: false,
            signs: false,
            colorAlong: false,
            moves: false,
            autoRotate: false,
            rotationAxis: 'y',
            stepsPerFrame: 6
        };
        this.alexander = new AlexanderDialog(document);
        this.panel = new ControlPanel(document, {
            session: this.session, view: this.view, theme: this.theme,
            onSelect: (id) => this.load(id),
            onRecenter: () => this.camera.recenter(),
            onExplain: () => this.alexander.show(this.session.knot, STRINGS.knots[this.session.entry.id].name),
            onTheme: (choice) => {
                chooseTheme(document, choice);
                this._refreshTheme(document);
            },
        });
        matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => this._refreshTheme(document));
        this._lastFrame = 0;
        this._lastMeasure = -Infinity;
        this._measured = false;
        this._frame = (time) => this._onFrame(time);
    }

    start() {
        this.load(CATALOG[0].id);
        requestAnimationFrame(this._frame);
    }

    load(id) {
        this.session.load(id);
        this.pointer.reset();
        this.moves.clear();
        this.renderer.setKnot(this.session.knot);
        this.camera.aspect = this.renderer.resize();
        this.camera.recenter();
        this._fitView(true);
        this._lastMeasure = -Infinity;
        this.panel.showEntry(this.session.entry);
    }

    _refreshTheme(document) {
        this.theme = readTheme(document);
        this.panel.showTheme(this.theme);
    }

    _onFrame(time) {
        // Tras una pestaña oculta el salto de tiempo no debe girar la vista de golpe
        const seconds = Math.min(time - this._lastFrame, 100) / 1000;
        this._lastFrame = time;
        const {session, camera, view} = this;

        const active = session.active;
        if (active) session.advance(view.stepsPerFrame, performance.now() + FRAME_BUDGET_MS);
        if (view.autoRotate && session.grabbedVertex === null) {
            session.rotate(AXES.map((axis) => (axis === view.rotationAxis ? 1 : 0)), AUTO_ROTATE_SPEED * seconds);
        }

        camera.aspect = this.renderer.resize();
        // Con la cuerda en la mano, mover la cámara cambiaría el punto que se arrastra
        if (session.grabbedVertex === null) this._fitView();
        else this.room.fit(session.knot.radius());
        if (view.walls) this.room.update(session.knot, camera, view.radius, view);
        else this.room.forgetMoves();
        this.renderer.render(camera, {
            radius: view.radius, colorAlong: view.colorAlong,
            colors: this.theme.strands, arcColors: this.theme.arcs,
            signColors: this.theme.signs, arrow: this.theme.arrow, background: this.theme.background,
            wall: this.theme.wall, grid: this.theme.grid, highlight: this._highlight(),
        }, view.walls ? this.room : null);
        this._showWallLabels();
        this._showMoves(time);

        this._report(time, active);
        requestAnimationFrame(this._frame);
    }

    /** Habitación y cámara siguen el tamaño del nudo. */
    _fitView(immediate = false) {
        const radius = this.session.knot.radius();
        this.room.fit(radius, immediate);
        this.camera.follow(this.view.walls ? this.room.viewRadius : radius, immediate);
    }

    _showWallLabels() {
        const walls = this.view.walls ? this.room.walls : [];
        this.wallLabels.show(walls.map((wall) => ({
            ...this.camera.project(this.room.labelPoint(wall)),
            axis: AXES[wall.axis], crossings: wall.diagram.crossings.length, opacity: wall.fade,
            uncolored: this.view.colorArcs && !wall.coloring,
            signSum: wall.signs?.sum ?? null, linked: this.session.knot.components.length > 1,
        })));
    }

    _showMoves(time) {
        const {view, room, moves, camera} = this, shown = view.walls && view.moves;
        if (!view.moves) moves.clear();
        if (shown) for (const wall of room.walls) moves.add(wall.axis, wall.moves, time);
        this.moveLabels.show(!shown ? [] : moves.recent(time).map(({type, change, at, axis, age}) => ({
            ...camera.project(room.wallPoint(room.walls[axis], this.session.knot, at)),
            // Entero la primera mitad y después se apaga
            type, change, opacity: room.walls[axis].fade * Math.min(1, 2 * (1 - age)),
        })));
        this.panel.showMoves(moves.counts);
    }

    _highlight() {
        const vertex = this.session.grabbedVertex ?? this.pointer.hoveredVertex;
        if (vertex === null) return null;
        const p = this.session.knot.positions;
        return {point: [p[3 * vertex], p[3 * vertex + 1], p[3 * vertex + 2]], radius: HIGHLIGHT_RADIUS};
    }

    /** Medidas cada tanto mientras algo se mueve, y una última al detenerse. */
    _report(time, active) {
        this.panel.showPhase(this.session.phase, this.session.steps);
        if (active) this._measured = false;
        if (this._measured || (this.session.active && time - this._lastMeasure < MEASURE_INTERVAL_MS)) return;
        this._lastMeasure = time;
        this._measured = !this.session.active;
        this.panel.showMeasures(this.session.measure());
    }
}
