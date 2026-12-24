/**
 * ShapeCharts — Cómo se va acomodando la cuerda: una línea por medida, desde que se cargó el nudo.
 *
 * Cada medida tiene su gráfico, porque no se comparan entre sí. El piso de cada uno es lo menos que puede dar en ese
 * nudo: la línea baja hacia ahí.
 */

import {NAMESPACE} from './diagram-svg.js';
import {CssClass} from './page.js';
import {STRINGS} from './strings.js';

/** Con más muestras que estas, se saca una de cada dos: la línea sigue entera, con menos detalle. */
const MAX_SAMPLES = 400;
/** Medidas del dibujo, que se estira al ancho del panel. */
const WIDTH = 280, HEIGHT = 52, MARGIN = 4;
/** Lo menos que abarca un gráfico de abajo hacia arriba: si no, un temblor mínimo parecería enorme. */
const MIN_RANGE = 0.5;

/** @enum {string} — las medidas, con el nombre que tienen en ShapeSample */
export const ShapeMeasure = Object.freeze({CROSSINGS: 'crossings', TURNS: 'turns'});

/**
 * @typedef {Object} ShapeSample
 * @property {number} step — de la relajación
 * @property {number} crossings — cruces promedio
 * @property {number} turns — curvatura total, en vueltas
 */

/**
 * Lo menos que puede dar cada medida en un nudo.
 * @typedef {Object} ShapeFloors
 * @property {number|null} crossings — null: no se sabe
 * @property {number} turns
 * @property {boolean} knotted — seguro que no es un círculo: las vueltas son siempre más, y no iguales, que su mínimo
 */

/** Las muestras de un nudo, en orden. */
export class ShapeHistory {
    constructor() {
        /** @type {ShapeSample[]} */
        this.samples = [];
    }

    /** @param {ShapeSample} sample — si el paso no avanzó, no se agrega */
    add(sample) {
        if (this.samples.length > 0 && sample.step <= this.samples.at(-1).step) return;
        if (this.samples.length >= MAX_SAMPLES) this.samples = this.samples.filter((_, i) => i % 2 === 0);
        this.samples.push(sample);
    }

    clear() {
        this.samples = [];
    }
}

export class ShapeCharts {
    /** @param {HTMLElement} container — los gráficos van al comienzo */
    constructor(container) {
        this._container = container;
        this._history = new ShapeHistory();
        /** @type {ShapeFloors|null} */
        this._floors = null;
        /** Hay algo nuevo que dibujar. */
        this._stale = true;
        /** Muestra señalada con el puntero; null: ninguna. @type {number|null} */
        this._pointed = null;
        this._charts = Object.values(ShapeMeasure).map((measure) => this._build(measure));
        container.prepend(...this._charts.map(({root}) => root));
    }

    /** Empieza de nuevo, con otro nudo. @param {ShapeFloors} floors */
    restart(floors) {
        this._floors = floors;
        this._history.clear();
        this._pointed = null;
        this._stale = true;
    }

    /** @param {ShapeFloors} value */
    set floors(value) {
        this._floors = value;
        this._stale = true;
    }

    /** @param {ShapeSample} sample */
    add(sample) {
        this._history.add(sample);
        this._stale = true;
    }

    /** Se llama en cada cuadro; dibuja solo si hay algo nuevo y el gráfico está a la vista. */
    update() {
        if (!this._stale || !this._floors || !this._container.checkVisibility()) return;
        this._stale = false;
        for (const chart of this._charts) this._draw(chart);
    }

    /** @param {string} measure — ShapeMeasure */
    _build(measure) {
        const document = this._container.ownerDocument;
        const create = (tag, className) => {
            const element = document.createElement(tag);
            element.className = className;
            return element;
        };
        const root = create('div', CssClass.SHAPE_CHART), name = document.createElement('span');
        const value = create('output', CssClass.SHAPE_VALUE), note = create('p', CssClass.HINT);
        // Cambia todo el tiempo: que no se lea en voz alta en cada paso
        value.ariaLive = 'off';
        name.textContent = STRINGS.shape.names[measure];
        const svg = document.createElementNS(NAMESPACE, 'svg');
        svg.setAttribute('viewBox', `0 0 ${WIDTH} ${HEIGHT}`);
        svg.setAttribute('preserveAspectRatio', 'none');
        svg.setAttribute('role', 'img');
        const [floor, pointer, line, dot] = [
            CssClass.SHAPE_FLOOR, CssClass.SHAPE_POINTER, CssClass.SHAPE_LINE, CssClass.SHAPE_DOT,
        ].map((className) => {
            const path = document.createElementNS(NAMESPACE, 'path');
            path.setAttribute('class', className);
            svg.append(path);
            return path;
        });
        floor.setAttribute('d', `M0 ${HEIGHT - MARGIN}H${WIDTH}`);
        svg.addEventListener('pointermove', (e) => this._point(e, svg));
        svg.addEventListener('pointerleave', () => this._point(null, svg));
        root.append(name, value, svg, note);
        return {measure, root, svg, value, note, pointer, line, dot};
    }

    /**
     * Señala la muestra más cercana, en los dos gráficos a la vez.
     * @param {PointerEvent|null} event — null: el puntero se fue
     * @param {SVGSVGElement} svg
     */
    _point(event, svg) {
        const {samples} = this._history;
        this._pointed = null;
        if (event && samples.length > 0) {
            const {left, width} = svg.getBoundingClientRect();
            const step = (event.clientX - left) / width * samples.at(-1).step;
            this._pointed = samples.reduce((best, sample) => (
                Math.abs(sample.step - step) < Math.abs(best - step) ? sample.step : best), samples[0].step);
        }
        this._stale = true;
    }

    /** @param {ReturnType<ShapeCharts['_build']>} chart */
    _draw({measure, svg, value, note, pointer, line, dot}) {
        const {samples} = this._history, floor = this._floors[measure], text = STRINGS.shape;
        for (const path of [pointer, line, dot]) path.removeAttribute('d');
        value.textContent = note.textContent = '';
        if (samples.length === 0) return;
        const last = samples.at(-1), shown = samples.find(({step}) => step === this._pointed) ?? last;
        const bottom = floor ?? 0, top = Math.max(bottom + MIN_RANGE, ...samples.map((sample) => sample[measure]));
        const at = (sample) => {
            const x = last.step > 0 ? WIDTH * sample.step / last.step : 0;
            const y = MARGIN + (HEIGHT - 2 * MARGIN) * (top - sample[measure]) / (top - bottom);
            return `${x.toFixed(1)} ${y.toFixed(1)}`;
        };
        line.setAttribute('d', `M${samples.map(at).join('L')}`);
        // Un tramo de largo cero, con las puntas redondeadas: un punto que no se deforma al estirar el dibujo
        dot.setAttribute('d', `M${at(shown)}h0`);
        if (shown !== last) pointer.setAttribute('d', `M${at(shown).split(' ')[0]} 0V${HEIGHT}`);
        const amount = text.amounts[measure](shown[measure]);
        value.textContent = shown === last ? amount : text.atStep(amount, shown.step);
        note.textContent = text.note(text.amounts[measure](samples[0][measure]),
            text.floors[measure](floor, this._floors.knotted));
        svg.setAttribute('aria-label', `${text.names[measure]}: ${amount}. ${note.textContent}`);
    }
}
