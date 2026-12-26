/**
 * Benchmark — La prueba de rendimiento: las mismas escenas, con las mismas opciones y el mismo tiempo en cualquier
 * equipo, para poder comparar informes.
 *
 * Corre en la app de verdad, que en cada cuadro le pregunta qué escena va y le cuenta cuánto tardó. Acá están las
 * escenas y las cuentas. Si se cambia una escena o una duración, hay que subir BENCHMARK_VERSION: los informes de antes
 * ya no se comparan con los nuevos.
 */

import {FRAMES_PER_SECOND} from '../core/pace.js';
import {RopeShape} from '../render/rope-shape.js';
import {FramePart} from './frame-times.js';

/** Con qué se reconoce un informe, y qué versión de la prueba es. */
export const BENCHMARK_FORMAT = 'nudario-benchmark', BENCHMARK_VERSION = 1;

/** Lo que se deja pasar al empezar cada escena: carga el nudo y se arman los programas de la placa. */
const WARM_UP_MS = 1000;
/** Cuadros en que se espera a la placa de video. Van aparte: esperarla los hace más lentos. */
const PROBE_FRAMES = 15;
/** El nudo más pesado del catálogo. */
const HEAVY = 'torus-7-10';

/**
 * @typedef {Object} BenchmarkScene
 * @property {string} id — sus textos están en STRINGS.benchmark.scenes
 * @property {string} knot — su id
 * @property {boolean} relaxing
 * @property {number} duration — milisegundos que se miden
 * @property {Partial<import('../ui/view-options.js').ViewOptions>} view — lo que cambia de DEFAULT_VIEW
 */

/**
 * La primera no hace nada: dice a cuántos cuadros por segundo va la pantalla. Con ondas, el trébol nunca se acomoda.
 * @type {readonly BenchmarkScene[]}
 */
export const SCENES = Object.freeze([
    {id: 'idle', knot: 'trefoil', relaxing: false, duration: 1500, view: {walls: false}},
    {id: 'simple', knot: 'trefoil', relaxing: true, duration: 5000, view: {walls: true, waving: true}},
    {id: 'tube', knot: HEAVY, relaxing: true, duration: 5000, view: {walls: false}},
    {id: 'walls', knot: HEAVY, relaxing: true, duration: 5000, view: {walls: true}},
    {id: 'ribbon', knot: HEAVY, relaxing: true, duration: 5000, view: {walls: true, shape: RopeShape.RIBBON}},
]);

/**
 * Qué frena una escena: la parte del cuadro que más tarda. NONE: va a toda velocidad. OTHER: ninguna de las medidas
 * explica la demora; puede ser el navegador, o el ahorro de energía.
 * @enum {string}
 */
export const Limit = Object.freeze({NONE: 'none', OTHER: 'other', ...FramePart});

/** Desde qué parte de lo ideal se da por bien. */
const GOOD = 0.9;
/** Qué parte del cuadro tiene que ocupar algo para ser lo que lo demora. */
const BLAMED = 0.5;
/** Las que hace el procesador. */
const WORK = Object.freeze([FramePart.SIMULATION, FramePart.WALLS, FramePart.DRAWING, FramePart.REST]);

/**
 * @typedef {Object} FrameSample
 * @property {number} time — milisegundos, del cuadro
 * @property {Record<string, number>} parts — por FramePart
 * @property {number} steps — los de la sesión
 * @property {boolean} active — hay algo que simular
 */

export class Benchmark {
    /**
     * @param {number} stepsPerFrame — los que tocan cada 1/60 s
     * @param {readonly BenchmarkScene[]} [scenes]
     */
    constructor(stepsPerFrame, scenes = SCENES) {
        this._stepsPerFrame = stepsPerFrame;
        this._scenes = scenes;
        /** @type {import('../ui/benchmark-dialog.js').SceneResult[]} */
        this.results = [];
        this._begin();
    }

    /** La que va ahora; null: ya terminó. @returns {BenchmarkScene|null} */
    get scene() {
        return this._scenes[this.results.length] ?? null;
    }

    /** En este cuadro hay que esperar a la placa de video. */
    get isProbing() {
        return this._probing;
    }

    /** Parte hecha, de 0 a 1. */
    get progress() {
        const lengthOf = ({duration}) => WARM_UP_MS + duration,
            total = this._scenes.reduce((s, v) => s + lengthOf(v), 0);
        const done = this._scenes.slice(0, this.results.length).reduce((s, v) => s + lengthOf(v), 0);
        return Math.min(1, (done + (this.scene ? Math.min(lengthOf(this.scene), this._elapsed) : 0)) / total);
    }

    /** Lo que tarda toda, en segundos, sin contar los cuadros en que se espera a la placa. */
    static get seconds() {
        return SCENES.reduce((sum, {duration}) => sum + WARM_UP_MS + duration, 0) / 1000;
    }

    /** Empieza una escena. */
    _begin() {
        this._start = null;
        this._elapsed = 0;
        this._probing = false;
        /** @type {FrameSample[]} */
        this._samples = [];
        /** @type {number[]} */
        this._waits = [];
    }

    /**
     * Terminó un cuadro de la escena.
     * @param {FrameSample} sample
     */
    add(sample) {
        if (!this.scene) return;
        this._start ??= sample.time;
        this._elapsed = sample.time - this._start;
        if (this._probing) {
            this._waits.push(sample.parts[FramePart.GPU]);
            if (this._waits.length >= PROBE_FRAMES) this._finish();
            return;
        }
        if (this._elapsed < WARM_UP_MS) return;
        this._samples.push({...sample, parts: {...sample.parts}});
        this._probing = this._elapsed >= WARM_UP_MS + this.scene.duration && this._samples.length > 1;
    }

    _finish() {
        const {scene, _samples: samples, _waits: waits, _stepsPerFrame: stepsPerFrame} = this;
        const refresh = this.results[0]?.interval.median ?? null;
        this.results.push(summarize(scene.id, samples, waits, {stepsPerFrame, refresh}));
        this._begin();
    }
}

/**
 * Las cuentas de una escena.
 * @param {string} id
 * @param {FrameSample[]} samples — al menos dos
 * @param {number[]} waits — milisegundos que se esperó a la placa, en otros cuadros
 * @param {{stepsPerFrame: number, refresh: number|null}} ideal — pasos cada 1/60 s, y milisegundos entre dos cuadros
 *   de la pantalla; null: es la escena que lo mide
 * @returns {import('../ui/benchmark-dialog.js').SceneResult}
 */
export function summarize(id, samples, waits, {stepsPerFrame, refresh}) {
    // Del primero no se sabe cuánto duró
    const frames = samples.slice(1), intervals = frames.map(({time}, k) => time - samples[k].time);
    const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
    const busy = frames.map(({parts}) => WORK.reduce((sum, part) => sum + parts[part], 0));
    const parts = Object.fromEntries(WORK.map((part) => [part, mean(frames.map((frame) => frame.parts[part]))]));
    parts[FramePart.GPU] = quantile(waits, 0.5);
    const steps = samples.at(-1).steps - samples[0].steps;
    const wanted = frames.reduce((sum, {active}, k) => (
        sum + (active ? stepsPerFrame * intervals[k] * FRAMES_PER_SECOND / 1000 : 0)), 0);
    const result = {
        id, frames: frames.length, fps: 1000 / mean(intervals),
        interval: {median: quantile(intervals, 0.5), p95: quantile(intervals, 0.95), max: Math.max(...intervals)},
        parts, busy: mean(busy), busyP95: quantile(busy, 0.95), steps,
        stepMs: steps > 0 ? parts[FramePart.SIMULATION] * frames.length / steps : 0,
        speed: wanted > 0 ? steps / wanted : null,
    };
    return {...result, limit: limitOf(result, refresh)};
}

/**
 * Qué frena una escena.
 * @param {Omit<import('../ui/benchmark-dialog.js').SceneResult, 'limit'>} result
 * @param {number|null} refresh — ver summarize()
 * @returns {string} Limit
 */
function limitOf({fps, speed, parts, busy, interval}, refresh) {
    const isSmooth = refresh === null || fps * refresh / 1000 >= GOOD;
    if (isSmooth && (speed === null || speed >= GOOD)) return Limit.NONE;
    const heaviest = WORK.reduce((most, part) => (parts[part] > parts[most] ? part : most));
    // Fluida pero lenta: no alcanzó el tiempo que se le da a la simulación
    if (isSmooth) return FramePart.SIMULATION;
    if (Math.max(busy, parts[FramePart.GPU]) < BLAMED * interval.median) return Limit.OTHER;
    return parts[FramePart.GPU] > busy ? FramePart.GPU : heaviest;
}

/**
 * @param {number[]} values
 * @param {number} q — 0..1: 0,5 es la mediana
 */
function quantile(values, q) {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
}
