/** LiveSamples — Las muestras de los datos en vivo: la forma de la cuerda y cuánto se tuerce la cinta. */

import {splitTwist} from '../core/geometry/writhe.js';
import {RopeShape} from '../render/rope-shape.js';

/** Cada cuánto se toma una mientras el nudo se mueve. */
const INTERVAL_MS = 100;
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
    }

    /** Otro nudo: los gráficos empiezan de nuevo. */
    restart() {
        this._lastShape = NO_SHAPE;
        this._panel.restartShape(this._session.shapeFloors);
        this._forgetTwist();
    }

    /**
     * Se llama en cada cuadro.
     * @param {number} time — milisegundos, del cuadro
     */
    update(time) {
        this._sampleShape(time);
        this._sampleTwist(time);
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

    /** @param {number} time — milisegundos, del cuadro */
    _sampleShape(time) {
        if (!this._isDue(this._lastShape, time)) return;
        const sample = this._session.shape;
        if (!sample) return;
        this._lastShape = {time, step: this._session.steps};
        this._panel.addShape(sample);
    }

    /**
     * También si la cinta es otra. En 4D no: ahí se atraviesa.
     * @param {number} time — milisegundos, del cuadro
     */
    _sampleTwist(time) {
        const {_session: session, _view: {shape, halfTurns, ribbonPlane}} = this;
        const twists = shape === RopeShape.RIBBON ? this._renderer.ribbonTwists : null;
        if (!twists) {
            if (this._lastTwist.on) this._forgetTwist();
            return;
        }
        if (!session.graspable) {
            // Al volver, la primera va enseguida
            this._lastTwist = {...this._lastTwist, step: NO_TWIST.step};
            return;
        }
        const step = session.steps, on = `${ribbonPlane} ${halfTurns}`;
        if (on === this._lastTwist.on && !this._isDue(this._lastTwist, time)) return;
        this._lastTwist = {time, step, on};
        this._panel.addTwist({step, ropes: twists.length, ...splitTwist(session.knot, halfTurns, twists)});
    }

    _forgetTwist() {
        this._lastTwist = NO_TWIST;
        this._panel.clearTwist();
    }
}
