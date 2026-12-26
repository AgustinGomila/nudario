/** LiveSamples — Las muestras de los datos en vivo: la forma de la cuerda y cuánto se tuerce la cinta. */

import {splitTwist} from '../core/geometry/writhe.js';
import {RopeShape} from '../render/rope-shape.js';

/** Cada cuánto se toma una mientras el nudo se mueve. */
const INTERVAL_MS = 100;
/** Lo que se cuenta por cuadro: con una cuerda larga, una muestra lleva varios. */
const BUDGET_MS = 2;
/** Todavía no hay ninguna: la próxima va enseguida. */
const NO_SHAPE = Object.freeze({time: -Infinity, step: -1});
const NO_TWIST = Object.freeze({...NO_SHAPE, on: ''});

export class LiveSamples {
    /**
     * @param {import('./knot-session.js').KnotSession} session
     * @param {import('../ui/view-options.js').ViewOptions} view
     * @param {{ribbonTwists: number[]|null}} renderer — el dibujo, que sabe cuánto se torció la cinta
     * @param {import('../ui/control-panel.js').ControlPanel} panel — recibe las muestras
     */
    constructor(session, view, renderer, panel) {
        this._session = session;
        this._view = view;
        this._renderer = renderer;
        this._panel = panel;
        this._lastShape = NO_SHAPE;
        /** `on`: de qué cinta era. */
        this._lastTwist = NO_TWIST;
        /** Lo que se está contando para la próxima muestra; null si no hay nada pendiente. */
        this._count = null;
    }

    /** Otro nudo: los gráficos empiezan de nuevo. */
    restart() {
        this._count = null;
        this._lastShape = NO_SHAPE;
        this._panel.restartShape(this._session.shapeFloors);
        this._forgetTwist();
    }

    /**
     * Se llama en cada cuadro.
     * @param {number} time — milisegundos, del cuadro
     */
    update(time) {
        if (this._count?.knot !== this._session.knot || !this._session.graspable) this._count = null;
        // Con la ventana plegada alcanza con la primera, que dice dónde empezó. Al abrirla, sigue desde ahí
        const wantsShape = (this._panel.showsLive || this._lastShape === NO_SHAPE)
            && this._isDue(this._lastShape, time);
        const wantsTwist = this._wantsTwist(time);
        if (!this._count && (wantsShape || wantsTwist)) this._start(time, wantsShape, wantsTwist);
        if (this._count?.areas.advance(performance.now() + BUDGET_MS)) this._finish();
        this._panel.showShape();
    }

    /**
     * Si la cuerda se movió desde la última muestra y ya toca otra. Al detenerse, la última va enseguida.
     * @param {{time: number, step: number}} last
     * @param {number} time — milisegundos, del cuadro
     */
    _isDue(last, time) {
        const {steps, active} = this._session;
        return steps !== last.step && (!active || time - last.time >= INTERVAL_MS);
    }

    /**
     * Si toca una muestra de la cinta: también si es otra. En 4D no: ahí se atraviesa.
     * @param {number} time — milisegundos, del cuadro
     */
    _wantsTwist(time) {
        if (this._view.shape !== RopeShape.RIBBON || !this._renderer.ribbonTwists) {
            if (this._lastTwist.on) this._forgetTwist();
            return false;
        }
        if (!this._session.graspable) {
            // Al volver, la primera va enseguida
            this._lastTwist = {...this._lastTwist, step: NO_TWIST.step};
            return false;
        }
        return this._ribbon !== this._lastTwist.on
            || (this._panel.showsLive && this._isDue(this._lastTwist, time));
    }

    /** Qué cinta es. */
    get _ribbon() {
        const {halfTurns, ribbonPlane} = this._view;
        return `${ribbonPlane} ${halfTurns}`;
    }

    /**
     * Empieza a contar, con la cuerda y la cinta como están ahora.
     * @param {number} time — milisegundos, del cuadro
     * @param {boolean} forShape
     * @param {boolean} forTwist
     */
    _start(time, forShape, forTwist) {
        const {_session: session, _view: {halfTurns}} = this, shape = session.startShape();
        if (!shape) return;
        const {step, turns, areas} = shape, twists = forTwist ? this._renderer.ribbonTwists : null;
        this._count = {knot: session.knot, areas, step, turns: forShape ? turns : null, twists, halfTurns};
        if (forShape) this._lastShape = {time, step};
        if (forTwist) this._lastTwist = {time, step, on: this._ribbon};
    }

    /** Le pasa al panel lo que se terminó de contar. */
    _finish() {
        const {areas: {crossings, writhes}, step, turns, twists, halfTurns} = this._count;
        this._count = null;
        if (turns !== null) this._panel.addShape({step, crossings, turns});
        if (twists) this._panel.addTwist({step, ropes: twists.length, ...splitTwist(writhes, halfTurns, twists)});
    }

    _forgetTwist() {
        this._lastTwist = NO_TWIST;
        if (this._count) this._count.twists = null;
        this._panel.clearTwist();
    }
}
