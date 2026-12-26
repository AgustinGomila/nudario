/**
 * Diagnostics — Lo que le fue pasando a la cuerda, para entender una falla después de verla.
 *
 * Anota siempre, aunque la ventana esté cerrada: cuando algo se ve mal, ya pasó. Guarda los últimos segundos en tramos.
 * Cada tramo empieza con el estado completo de la relajación y sigue con lo que hizo la mano en cada cuadro, así que se
 * puede repetir igual en otro lado: ver tools/diagnose.mjs. Los tramos en que se detectó un problema se conservan.
 */

import {Anomaly, anomaliesOf, measureStrain} from '../core/dynamics/strain.js';
import {FramePart} from './frame-times.js';

/** Cuadros de cada tramo, y cuántos se guardan: unos diez segundos. */
const SEGMENT_FRAMES = 120, SEGMENTS = 5;
/** Cuántos problemas conservan sus tramos: el primero, que suele ser la causa, y los últimos. */
const CAPTURES = 4;
/** Cuántas cosas de las que pasaron se recuerdan. */
const EVENTS = 60;
/** Cuadros de 1/60 s sin un problema para que, si vuelve, cuente como otro. */
const REARM_FRAMES = 60;
/** Ídem, sin tocar nada para que la cuerda tenga que estar tranquila, y con todo su lugar. */
const CALM_FRAMES = 240;
/** Cifras de las medidas. Los lugares de la mano van enteros: hacen falta para repetir. */
const DIGITS = 4;
/** Ídem, de los milisegundos. */
const TIME_DIGITS = 2;
/** Las partes del cuadro que se anotan. La espera de la placa de video se mide solo en la prueba de rendimiento. */
const PARTS = Object.freeze([FramePart.SIMULATION, FramePart.WALLS, FramePart.DRAWING, FramePart.REST]);
/** Cómo se llama su dato: `rest`, solo, ya es la distancia de apoyo. @param {string} part — FramePart */
const timeField = (part) => `${part}Ms`;
/** Cuadros del resumen que se copia, y cada cuántos va uno. */
const SUMMARY_ROWS = 30, SUMMARY_EVERY = 8;

/** Con qué se reconoce un informe, y qué versión de este formato es. */
export const REPORT_FORMAT = 'nudario-diagnostics', REPORT_VERSION = 1;

/**
 * Lo que se anota de cada cuadro, en este orden. Los textos que los explican están en STRINGS.diagnostics.fields.
 * @type {readonly string[]}
 */
export const FIELDS = Object.freeze([
    'time', 'step', 'longest', 'longestAt', 'shortest', 'sharp', 'sharpest', 'sharpestAt', 'clearance', 'movement',
    'rest', 'shapeStrength', 'pullStrength', 'vertex', 'x', 'y', 'z', 'touchedAt', 'frames',
    ...PARTS.map(timeField),
]);

/**
 * Lo que puede pasar, además de los problemas (Anomaly). SETUP: cambió alguna opción que mueve la cuerda.
 * @enum {string}
 */
export const Happening = Object.freeze({KNOT: 'knot', GRAB: 'grab', RELEASE: 'release', SETUP: 'setup'});

/**
 * @typedef {Object} DiagnosticEvent
 * @property {string} type — Happening o Anomaly
 * @property {number} time — milisegundos desde que se abrió la página
 * @property {number} step
 * @property {string} knot — su id
 * @property {number|null} vertex — el que tiene que ver, si hay uno
 */

/**
 * @typedef {Object} Segment
 * @property {number} id
 * @property {string} knot — su id
 * @property {ReturnType<import('./knot-modes.js').Relaxation['save']>} start — el estado antes del primer cuadro
 * @property {Object} setup — con qué opciones empieza: KnotSession.setup
 * @property {{row: number, setup: Object}[]} changes — las que siguen, desde qué cuadro
 * @property {number[][]} rows — un cuadro cada una, según FIELDS
 * @property {boolean} turned — en el medio se giró el nudo, y repetido va a dar distinto
 */

export class Diagnostics {
    /** @param {import('./knot-session.js').KnotSession} session */
    constructor(session) {
        this._session = session;
        /** @type {DiagnosticEvent[]} */
        this.events = [];
        /** La última muestra, por nombre; null: no hay nada que medir. @type {Record<string, number>|null} */
        this.sample = null;
        /** Los problemas de ahora. @type {string[]} — Anomaly */
        this.anomalies = [];
        /** @type {Segment[]} */
        this._segments = [];
        /** @type {{event: DiagnosticEvent, segments: Segment[]}[]} */
        this._captures = [];
        this._nextId = 0;
        /** Lo que tardó este cuadro, por FramePart; null: no se midió. */
        this._parts = null;
        this._forget();
        /** Por problema, cuántos cuadros faltan para que pueda contarse de nuevo. @type {Map<string, number>} */
        this._recent = new Map();
        this._time = 0;
    }

    /** Lo que sigue no continúa lo anterior. */
    _forget() {
        this._knot = null;
        this._step = -1;
        /** Cuánto llevaba la sesión en la última muestra: KnotSession.elapsed. */
        this._elapsed = this._session.elapsed;
        this._vertex = null;
        this._setup = '';
        this._frame = '';
        this._calm = 0;
        this._loose = 0;
        this.sample = null;
        this.anomalies = [];
    }

    /**
     * Se llama en cada cuadro, después de simular.
     * @param {number} time — milisegundos, del cuadro
     * @param {Record<string, number>|null} [parts] — cuánto tardó cada parte: ver FrameTimes
     */
    update(time, parts = null) {
        const {_session: session} = this;
        this._parts = parts;
        this._time = Math.round(time);
        if (!session.graspable) {
            if (this._knot) this._forget();
            return;
        }
        if (session.restingKnot !== this._knot) this._begin();
        else if (session.steps !== this._step) this._add();
    }

    /** El polinomio dejó de ser el del comienzo. */
    reportBroken() {
        this._detect(Anomaly.BROKEN, null);
    }

    /** Otro nudo, o se volvió de 4D. */
    _begin() {
        const {_session: session} = this;
        this._forget();
        this._segments = [];
        this._recent.clear();
        this._knot = session.restingKnot;
        this._note(Happening.KNOT, null);
        this._setup = JSON.stringify(this._session.setup);
        this._measure();
        this._openSegment();
    }

    /** Un cuadro más. */
    _add() {
        const {_session: session} = this, segment = this._segments.at(-1), {setup, pull} = session;
        const text = JSON.stringify(setup), frame = session.frame.join();
        const changed = text !== this._setup, frames = session.elapsed - this._elapsed;
        const vertex = pull?.vertex ?? null, grabbed = vertex !== null && vertex !== this._vertex;
        if (grabbed) this._note(Happening.GRAB, vertex);
        else if (vertex === null && this._vertex !== null) this._note(Happening.RELEASE, this._vertex);
        if (changed) {
            segment.changes.push({row: segment.rows.length, setup});
            this._note(Happening.SETUP, null);
        }
        if (frame !== this._frame) segment.turned = true;
        const {rope: {waveAmplitude, shake, diameter}, relaxing} = setup;
        this._loose = vertex !== null || changed || !relaxing ? 0 : this._loose + frames;
        const restless = this._loose === 0 || waveAmplitude > 0 || shake > 0 || frame !== this._frame;
        this._calm = restless ? 0 : this._calm + frames;
        this._setup = text;
        this._vertex = vertex;
        this._frame = frame;
        this._measure();
        segment.rows.push(FIELDS.map((name) => this.sample[name]));

        this.anomalies = anomaliesOf(this.sample, {
            loose: this._loose >= CALM_FRAMES, diameter, calm: this._calm >= CALM_FRAMES,
        });
        for (const [type, left] of this._recent) {
            if (left <= 0) this._recent.delete(type);
            else this._recent.set(type, left - frames);
        }
        for (const type of this.anomalies) this._detect(type, this._placeOf(type));
        if (segment.rows.length >= SEGMENT_FRAMES) this._openSegment();
    }

    /** Toma la muestra de este cuadro. */
    _measure() {
        const {_session: session} = this, {vertex = null, target: [x, y, z] = [null, null, null]} = session.pull ?? {};
        const measured = {...measureStrain(session.restingKnot), ...session.effort};
        for (const [name, value] of Object.entries(measured)) measured[name] = Number(value.toFixed(DIGITS));
        this._step = session.steps;
        this.sample = {
            time: this._time, step: this._step, ...measured, vertex, x, y, z, touchedAt: session.touchedAt,
            frames: session.elapsed - this._elapsed,
            ...Object.fromEntries(PARTS.map((part) => [
                timeField(part), this._parts && Number(this._parts[part].toFixed(TIME_DIGITS)),
            ])),
        };
        this._elapsed = session.elapsed;
    }

    /** Empieza un tramo desde como está la cuerda ahora. */
    _openSegment() {
        const {_session: session} = this;
        this._segments.push({
            id: this._nextId++, knot: session.entry.id, start: session.save(), setup: session.setup, changes: [],
            rows: [], turned: false,
        });
        if (this._segments.length > SEGMENTS) this._segments.shift();
        this._frame = session.frame.join();
    }

    /** @param {string} type — Anomaly @param {number|null} vertex */
    _detect(type, vertex) {
        const isNew = !this._recent.has(type);
        this._recent.set(type, REARM_FRAMES);
        if (!isNew || !this._knot) return;
        const event = this._note(type, vertex);
        // El tramo de ahora se sigue llenando: también queda lo que pasó después
        this._captures.push({event, segments: this._segments.slice(-2)});
        if (this._captures.length > CAPTURES) this._captures.splice(1, 1);
    }

    /** El vértice en que se ve un problema. @param {string} type — Anomaly */
    _placeOf(type) {
        if (type === Anomaly.STRETCHED) return this.sample.longestAt;
        return type === Anomaly.SPIKES ? this.sample.sharpestAt : this.sample.vertex;
    }

    /**
     * @param {string} type — Happening o Anomaly
     * @param {number|null} vertex
     * @returns {DiagnosticEvent}
     */
    _note(type, vertex) {
        const {entry, steps} = this._session, event = {type, time: this._time, step: steps, knot: entry.id, vertex};
        this.events.push(event);
        if (this.events.length > EVENTS) this.events.shift();
        return event;
    }

    /**
     * Todo lo anotado, para guardarlo en un archivo.
     * @param {Object} context — lo que hay que saber además: opciones de la vista, navegador, qué es cada campo
     */
    report(context) {
        const captured = this._captures.flatMap(({segments}) => segments);
        const segments = [...new Set([...captured, ...this._segments])].sort((a, b) => a.id - b.id);
        return {
            ...this._heading(context), events: this.events,
            captures: this._captures.map(({event, segments: own}) => ({event, segments: own.map(({id}) => id)})),
            segments,
        };
    }

    /**
     * Lo principal, sin las posiciones: entra en un mensaje.
     * @param {Object} context — ver report()
     */
    summary(context) {
        const rows = this._segments.flatMap(({rows: own}) => own);
        return {
            ...this._heading(context), events: this.events,
            rows: rows.filter((_, k) => (rows.length - 1 - k) % SUMMARY_EVERY === 0).slice(-SUMMARY_ROWS),
        };
    }

    /** @param {Object} context — ver report() */
    _heading(context) {
        const {_session: {entry, restingKnot, phase, steps, setup}, sample, anomalies} = this;
        return {
            format: REPORT_FORMAT, version: REPORT_VERSION, ...context,
            knot: {
                id: entry.id, symbol: entry.symbol, vertices: restingKnot.vertexCount,
                ropes: restingKnot.components.length,
            },
            phase, steps, setup, now: sample, anomalies, fields: FIELDS,
        };
    }
}
