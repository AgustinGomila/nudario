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
export const BENCHMARK_FORMAT = 'nudario-benchmark', BENCHMARK_VERSION = 5;

/** Lo que se deja pasar al empezar cada escena: carga el nudo y se arman los programas de la placa. */
const WARM_UP_MS = 1000;
/** Ídem, si además tiene que encontrar la resolución: ver Sharpness. */
const ADAPTING_MS = 4000;
/**
 * Cuadros en que se espera a la placa de video, con cada resolución. Van aparte: esperarla los hace más lentos. Los
 * primeros no cuentan, porque al cambiar el tamaño del lienzo la placa reserva lugar.
 */
const PROBE_FRAMES = 15, PROBE_SKIPPED = 3;
/** Con la mitad a lo ancho y a lo alto: si la placa tarda mucho menos, lo que le cuesta son los píxeles. */
const RESOLUTIONS = Object.freeze([1, 0.5]);
/** El nudo más pesado del catálogo. */
const HEAVY = 'torus-7-10';

/**
 * @typedef {Object} BenchmarkScene
 * @property {string} id — sus textos están en STRINGS.benchmark.scenes
 * @property {string} knot — su id
 * @property {boolean} relaxing
 * @property {boolean} threaded — la relajación va en otro hilo, como va casi siempre
 * @property {number} [resolution] — parte de los píxeles, a lo ancho y a lo alto; si no dice, todos
 * @property {boolean} [adaptive] — con la resolución que elija Sharpness
 * @property {number} duration — milisegundos que se miden
 * @property {Partial<import('../ui/view-options.js').ViewOptions>} view — lo que cambia de DEFAULT_VIEW
 */

/**
 * La primera no hace nada: dice a cuántos cuadros por segundo va la pantalla. Con ondas, el trébol nunca se acomoda.
 * Desde `simpleThread` la relajación va en otro hilo; en las de antes, en la página, como al girar solo. `simpleLow`
 * es para saber si los píxeles importan, y las dos últimas son como se ve la app de verdad.
 * @type {readonly BenchmarkScene[]}
 */
export const SCENES = Object.freeze([
    {id: 'idle', knot: 'trefoil', relaxing: false, threaded: false, duration: 1500, view: {walls: false}},
    {id: 'simple', knot: 'trefoil', relaxing: true, threaded: false, duration: 5000, view: {walls: true, waving: true}},
    {id: 'tube', knot: HEAVY, relaxing: true, threaded: false, duration: 5000, view: {walls: false}},
    {id: 'walls', knot: HEAVY, relaxing: true, threaded: false, duration: 5000, view: {walls: true}},
    {
        id: 'ribbon', knot: HEAVY, relaxing: true, threaded: false, duration: 5000,
        view: {walls: true, shape: RopeShape.RIBBON},
    },
    {
        id: 'simpleThread', knot: 'trefoil', relaxing: true, threaded: true, duration: 5000,
        view: {walls: true, waving: true},
    },
    {id: 'tubeThread', knot: HEAVY, relaxing: true, threaded: true, duration: 5000, view: {walls: false}},
    {
        id: 'simpleLow', knot: 'trefoil', relaxing: true, threaded: true, resolution: 0.65, duration: 5000,
        view: {walls: true, waving: true},
    },
    {
        id: 'simpleSharp', knot: 'trefoil', relaxing: true, threaded: true, adaptive: true, duration: 4000,
        view: {walls: true, waving: true},
    },
    {
        id: 'tubeSharp', knot: HEAVY, relaxing: true, threaded: true, adaptive: true, duration: 4000,
        view: {walls: false},
    },
]);

/** Lo que se deja pasar antes de medir, en milisegundos. @param {BenchmarkScene} scene */
const warmUpOf = ({adaptive}) => (adaptive ? ADAPTING_MS : WARM_UP_MS);

/**
 * Qué le quita fluidez a una escena: la parte del cuadro que más tarda. NONE: va tan fluida como la
 * pantalla. OTHER: ninguna de las medidas explica la demora; puede ser el navegador, o el ahorro de energía.
 * @enum {string}
 */
export const Limit = Object.freeze({NONE: 'none', OTHER: 'other', ...FramePart});

/**
 * Por qué el nudo no va a su velocidad. NONE: va. SIMULATION: no entran más pasos en el tiempo que se les da. FRAMES:
 * entrarían, pero hay tan pocos cuadros que se llega al tope de pasos por cuadro.
 * @enum {string}
 */
export const Pace = Object.freeze({NONE: 'none', SIMULATION: 'simulation', FRAMES: 'frames'});

/** Desde qué parte de lo ideal se da por bien. */
const GOOD = 0.9;
/** Qué parte del cuadro tiene que ocupar algo para ser lo que lo demora. */
const BLAMED = 0.5;
/** Desde qué parte de su tiempo la simulación se da por llena: el último paso puede no entrar. */
const FULL = 0.7;
/** Las que hace el procesador. */
const WORK = Object.freeze([FramePart.SIMULATION, FramePart.WALLS, FramePart.DRAWING, FramePart.REST]);

/**
 * @typedef {Object} FrameSample
 * @property {number} time — milisegundos, del cuadro
 * @property {Record<string, number>} parts — por FramePart
 * @property {number} steps — los de la sesión
 * @property {boolean} active — hay algo que simular
 * @property {number} budget — milisegundos que se le dan a la simulación
 * @property {number|null} remote — los que lleva simulando el otro hilo; null: simula este
 * @property {number} resolution — parte de los píxeles, a lo ancho y a lo alto
 * @property {import('./sharpness.js').Trial[]|null} trials — cómo se la eligió; null: no se eligió
 */

export class Benchmark {
    /** @param {{stepsPerFrame: number, budget: number}} ideal — ver summarize() */
    constructor(ideal) {
        this._ideal = ideal;
        this._scenes = SCENES;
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

    /** Qué parte de los píxeles se usa en este cuadro, a lo ancho y a lo alto. */
    get resolution() {
        return RESOLUTIONS[this._waits.length - 1] ?? this.scene?.resolution ?? 1;
    }

    /** Parte hecha, de 0 a 1. */
    get progress() {
        const lengthOf = (scene) => warmUpOf(scene) + scene.duration,
            total = this._scenes.reduce((s, v) => s + lengthOf(v), 0);
        const done = this._scenes.slice(0, this.results.length).reduce((s, v) => s + lengthOf(v), 0);
        return Math.min(1, (done + (this.scene ? Math.min(lengthOf(this.scene), this._elapsed) : 0)) / total);
    }

    /** Lo que tarda toda, en segundos, sin contar los cuadros en que se espera a la placa. */
    static get seconds() {
        return SCENES.reduce((sum, scene) => sum + warmUpOf(scene) + scene.duration, 0) / 1000;
    }

    /** Empieza una escena. */
    _begin() {
        this._start = null;
        this._elapsed = 0;
        this._probing = false;
        /** @type {FrameSample[]} */
        this._samples = [];
        /** Lo que se esperó a la placa, por resolución. @type {number[][]} */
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
            const waits = this._waits.at(-1);
            waits.push(sample.parts[FramePart.GPU]);
            if (waits.length < PROBE_FRAMES) return;
            if (this._waits.length < RESOLUTIONS.length) this._waits.push([]);
            else this._finish();
            return;
        }
        const warmUp = warmUpOf(this.scene);
        if (this._elapsed < warmUp) return;
        this._samples.push({...sample, parts: {...sample.parts}});
        this._probing = this._elapsed >= warmUp + this.scene.duration && this._samples.length > 1;
        if (this._probing) this._waits.push([]);
    }

    _finish() {
        const {scene, _samples: samples, _waits: waits, _ideal: ideal} = this;
        const refresh = this.results[0]?.interval.median ?? null;
        this.results.push(summarize(scene.id, samples, waits, {...ideal, refresh}));
        this._begin();
    }
}

/**
 * Las cuentas de una escena.
 * @param {string} id
 * @param {FrameSample[]} samples — al menos dos
 * @param {number[][]} waits — milisegundos que se esperó a la placa en otros cuadros: con todos los píxeles, y con un
 *   cuarto
 * @param {{stepsPerFrame: number, budget: number, refresh: number|null}} ideal — pasos cada 1/60 s; milisegundos por
 *   cuadro para simular; y los que hay entre dos cuadros de la pantalla, o null si es la escena que lo mide
 * @returns {import('../ui/benchmark-dialog.js').SceneResult}
 */
export function summarize(id, samples, waits, {stepsPerFrame, budget, refresh}) {
    // Del primero no se sabe cuánto duró
    const frames = samples.slice(1), intervals = frames.map(({time}, k) => time - samples[k].time);
    const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
    const busy = frames.map(({parts}) => WORK.reduce((sum, part) => sum + parts[part], 0));
    const parts = Object.fromEntries(WORK.map((part) => [part, mean(frames.map((frame) => frame.parts[part]))]));
    const [gpu, gpuQuarter] = waits.map((all) => quantile(all.slice(PROBE_SKIPPED), 0.5));
    parts[FramePart.GPU] = gpu;
    const steps = samples.at(-1).steps - samples[0].steps, threaded = samples[0].remote !== null;
    const simulated = threaded ? samples.at(-1).remote - samples[0].remote
        : parts[FramePart.SIMULATION] * frames.length;
    const wanted = frames.reduce((sum, {active}, k) => (
        sum + (active ? stepsPerFrame * intervals[k] * FRAMES_PER_SECOND / 1000 : 0)), 0);
    const result = {
        id,
        frames: frames.length,
        fps: 1000 / mean(intervals),
        interval: {median: quantile(intervals, 0.5), p95: quantile(intervals, 0.95), max: Math.max(...intervals)},
        parts,
        busy: mean(busy),
        busyP95: quantile(busy, 0.95),
        gpuQuarter,
        steps,
        budget: samples.at(-1).budget,
        resolution: samples.at(-1).resolution,
        trials: samples.at(-1).trials,
        threaded,
        stepMs: steps > 0 ? simulated / steps : 0,
        speed: wanted > 0 ? steps / wanted : null,
    };
    return {...result, limit: limitOf(result, refresh), pace: paceOf(result, budget)};
}

/**
 * Qué le quita fluidez a una escena.
 * @param {Omit<import('../ui/benchmark-dialog.js').SceneResult, 'limit'|'pace'>} result
 * @param {number|null} refresh — ver summarize()
 * @returns {string} Limit
 */
function limitOf({fps, parts, busy, interval}, refresh) {
    if (refresh === null || fps * refresh / 1000 >= GOOD) return Limit.NONE;
    const heaviest = WORK.reduce((most, part) => (parts[part] > parts[most] ? part : most));
    if (Math.max(busy, parts[FramePart.GPU]) < BLAMED * interval.median) return Limit.OTHER;
    return parts[FramePart.GPU] > busy ? FramePart.GPU : heaviest;
}

/**
 * Por qué el nudo va más lento.
 * @param {{speed: number|null, parts: Record<string, number>, threaded: boolean}} result
 * @param {number} budget — ver summarize()
 * @returns {string} Pace
 */
function paceOf({speed, parts, threaded}, budget) {
    if (speed === null || speed >= GOOD) return Pace.NONE;
    // En otro hilo no espera a los cuadros
    return threaded || parts[FramePart.SIMULATION] >= FULL * budget ? Pace.SIMULATION : Pace.FRAMES;
}

/**
 * @param {number[]} values
 * @param {number} q — 0..1: 0,5 es la mediana
 */
function quantile(values, q) {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
}
