/**
 * BenchmarkDialog — La ventana de la prueba de rendimiento: la explica, muestra cómo va y arma el informe para mandar.
 *
 * Es modal también mientras corre: así nadie toca el nudo ni las opciones, y todas las pruebas son iguales.
 */

import {CssClass, ElementId, findElement} from './page.js';
import {saveFile} from './save-file.js';
import {STRINGS} from './strings.js';

const JSON_TYPE = 'application/json';
/** Cifras de lo que se mide. */
const DIGITS = 3;

const TEXT = STRINGS.benchmark;

/**
 * Lo que un navegador no dice queda en null.
 * @typedef {Object} Device
 * @property {string|null} model
 * @property {string|null} platform — sistema, con su versión
 * @property {string} userAgent
 * @property {number|null} cores — hilos del procesador
 * @property {number|null} memory — GB, redondeado; el navegador no dice más de 8
 * @property {string} gpu
 * @property {number} samples — por píxel, para suavizar los bordes
 * @property {[number, number]} screen — en píxeles de la página
 * @property {number} pixelRatio
 * @property {[number, number]} canvas — en píxeles de verdad
 * @property {boolean} touch
 * @property {number} clockMs — la menor diferencia que da el reloj: con menos no se mide
 */

/**
 * @typedef {Object} SceneResult
 * @property {string} id
 * @property {number} frames
 * @property {number} fps
 * @property {{median: number, p95: number, max: number}} interval — entre cuadros, en milisegundos
 * @property {Record<string, number>} parts — milisegundos por cuadro, en promedio; la placa, la mediana de la espera
 * @property {number} busy — ídem, todo lo del procesador
 * @property {number} busyP95
 * @property {number} gpuQuarter — la espera a la placa con un cuarto de los píxeles
 * @property {number} steps
 * @property {number} budget — milisegundos por cuadro para simular, al final: más de lo normal si sobraba lugar
 * @property {number} resolution — parte de los píxeles, a lo ancho y a lo alto, al final
 * @property {{resolution: number, interval: number, busy: number}[]|null} trials — cómo se la eligió, si se eligió: un
 *   promedio cada 0,6 s
 * @property {boolean} threaded — la relajación fue en otro hilo: en `parts` está solo lo que llevó recibirla
 * @property {number} stepMs — milisegundos por paso, en el hilo que sea; 0: no hubo
 * @property {number|null} speed — pasos que dio, sobre los que tocaban; null: no tocaba ninguno
 * @property {string} limit — Limit: qué le quita fluidez
 * @property {string} pace — Pace: por qué el nudo no va a su velocidad
 */

/**
 * @typedef {Object} BenchmarkReport
 * @property {string} format
 * @property {number} version
 * @property {string} date — ISO
 * @property {Device} device
 * @property {number} refresh — cuadros por segundo de la pantalla
 * @property {SceneResult[]} scenes
 */

export class BenchmarkDialog {
    /**
     * @param {Document} document
     * @param {Object} actions
     * @param {number} actions.seconds — cuánto dura
     * @param {() => void} actions.onStart
     * @param {() => void} actions.onStop — se la cerró antes de terminar
     */
    constructor(document, {seconds, onStart, onStop}) {
        this._document = document;
        const find = (id) => findElement(document, id);
        this._dialog = find(ElementId.BENCHMARK);
        this._intro = find(ElementId.BENCHMARK_INTRO);
        this._running = find(ElementId.BENCHMARK_RUNNING);
        this._result = find(ElementId.BENCHMARK_RESULT);
        this._progress = find(ElementId.BENCHMARK_PROGRESS);
        this._scene = find(ElementId.BENCHMARK_SCENE);
        this._list = find(ElementId.BENCHMARK_LIST);
        this._status = find(ElementId.BENCHMARK_STATUS);
        this._notice = find(ElementId.BENCHMARK_NOTICE);
        this._share = find(ElementId.BENCHMARK_SHARE);
        /** @type {BenchmarkReport|null} */
        this._report = null;
        find(ElementId.BENCHMARK_LENGTH).textContent = TEXT.length(Math.round(seconds));
        for (const id of [ElementId.BENCHMARK_OPEN, ElementId.BENCHMARK_FROM_PANEL]) {
            find(id).addEventListener('click', () => this._open());
        }
        for (const id of [ElementId.BENCHMARK_START, ElementId.BENCHMARK_AGAIN]) {
            find(id).addEventListener('click', () => {
                this._show(this._running);
                onStart();
            });
        }
        find(ElementId.BENCHMARK_CLOSE).addEventListener('click', () => this._dialog.close());
        this._dialog.addEventListener('close', () => {
            if (!this._running.hidden) onStop();
        });
        find(ElementId.BENCHMARK_DOWNLOAD).addEventListener('click', () => {
            saveFile(document, `${TEXT.file}.json`, JSON_TYPE, JSON.stringify(this._report, null, 2));
        });
        find(ElementId.BENCHMARK_COPY).addEventListener('click', () => this._copy());
        // En la computadora casi no se usa, y sin https no existe
        this._share.hidden = !document.defaultView.navigator.share;
        this._share.addEventListener('click', () => this._send());
    }

    _open() {
        // Se abrió desde la ayuda, o desde el diagnóstico
        findElement(this._document, ElementId.BENCHMARK_OPEN).closest('[popover]').hidePopover();
        this._notice.textContent = '';
        this._show(this._report ? this._result : this._intro);
        this._dialog.showModal();
    }

    /** @param {HTMLElement} shown — una de las tres partes */
    _show(shown) {
        for (const part of [this._intro, this._running, this._result]) part.hidden = part !== shown;
        // Mientras corre se tiene que ver el nudo
        this._dialog.classList.toggle(CssClass.RUNNING, shown === this._running);
        this._status.textContent = '';
    }

    /**
     * Cómo va.
     * @param {string} scene — su id
     * @param {number} progress — 0..1
     */
    showProgress(scene, progress) {
        this._progress.value = progress;
        const text = TEXT.scenes[scene];
        // Los lectores de pantalla lo leen cada vez que se escribe
        if (this._scene.textContent !== text) this._scene.textContent = text;
    }

    /** No se pudo terminar: hay que empezar de nuevo. */
    interrupt() {
        this._show(this._intro);
        this._notice.textContent = TEXT.interrupted;
    }

    /** @param {BenchmarkReport} report */
    showReport(report) {
        this._report = rounded(report);
        this._show(this._result);
        this._list.replaceChildren(...this._report.scenes.filter(({speed}) => speed !== null).flatMap((scene) => {
            const name = this._document.createElement('dt'), value = this._document.createElement('dd');
            name.textContent = TEXT.scenes[scene.id];
            value.textContent = TEXT.result(scene);
            return [name, value];
        }));
    }

    async _copy() {
        try {
            await navigator.clipboard.writeText(reportText(this._report));
            this._status.textContent = TEXT.copied;
        } catch {
            this._status.textContent = TEXT.notCopied;
        }
    }

    async _send() {
        try {
            await navigator.share({title: TEXT.title, text: reportText(this._report)});
        } catch { /* se arrepintió */
        }
    }
}

/**
 * El informe para un mensaje: primero para leer, y al final todos los datos.
 * @param {BenchmarkReport} report
 */
export function reportText(report) {
    const {device, refresh, scenes, version} = report;
    return [
        `${TEXT.title} (${version})`, TEXT.device(device), TEXT.refresh(refresh), '',
        ...scenes.filter(({speed}) => speed !== null).flatMap((scene) => [
            `${TEXT.scenes[scene.id]}: ${TEXT.result(scene)}`, `  ${TEXT.parts(scene)}`,
        ]),
        '', JSON.stringify(report),
    ].join('\n');
}

/**
 * Los mismos datos sin decimales de más, que no dicen nada y alargan el mensaje.
 * @template T
 * @param {T} value
 * @returns {T}
 */
export function rounded(value) {
    return JSON.parse(JSON.stringify(value, (_, v) => (typeof v === 'number' ? Number(v.toFixed(DIGITS)) : v)));
}
