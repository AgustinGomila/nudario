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
/** Medidas del dibujo, que se estira al ancho del cuadro. */
const WIDTH = 280, HEIGHT = 52, MARGIN = 4;
/** Lo menos que abarca un gráfico de abajo hacia arriba: si no, un temblor mínimo parecería enorme. */
const MIN_RANGE = 0.5;

/** @enum {string} — las medidas, con el nombre que tienen en ShapeSample */
const ShapeMeasure = Object.freeze({CROSSINGS: 'crossings', TURNS: 'turns'});

/**
 * @typedef {Object} ShapeSample
 * @property {number} step — de la relajación
 * @property {number} crossings — cruces promedio
 * @property {number} turns — curvatura total, en vueltas
 */

/** @typedef {ShapeSample|import('./twist-charts.js').TwistSample} LiveSample */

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
        /** @type {LiveSample[]} */
        this.samples = [];
    }

    /** @param {LiveSample} sample — si el paso no avanzó, no se agrega */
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
    /**
     * @param {HTMLElement} container — donde van los gráficos
     * @param {string[]} [measures] — sus nombres en cada muestra
     */
    constructor(container, measures = Object.values(ShapeMeasure)) {
        this._container = container;
        this._history = new ShapeHistory();
        /** @type {ShapeFloors|null} */
        this._floors = null;
        /** Hay algo nuevo que dibujar. */
        this._stale = true;
        /** Muestra señalada con el puntero; null: ninguna. @type {number|null} */
        this._pointed = null;
        this._charts = measures.map((measure) => this._build(measure));
        container.append(...this._charts.map(({root}) => root));
    }

    /** Empieza de nuevo, con otro nudo. @param {ShapeFloors|null} floors — null: no tienen mínimo */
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

    /** @param {LiveSample} sample */
    add(sample) {
        this._history.add(sample);
        this._stale = true;
    }

    /** Se llama en cada cuadro; dibuja solo si hay algo nuevo y el gráfico está a la vista. */
    update() {
        if (!this._stale || !this._container.checkVisibility()) return;
        this._stale = false;
        for (const chart of this._charts) this._draw(chart);
    }

    /** @param {string} measure — su nombre en cada muestra */
    _build(measure) {
        const document = this._container.ownerDocument;
        const create = (tag, className) => {
            const element = document.createElement(tag);
            element.className = className;
            return element;
        };
        const root = create('div', CssClass.SHAPE_CHART), name = document.createElement('span');
        const value = create('output', CssClass.SHAPE_VALUE), note = create('p', CssClass.HINT);
        const moment = create('span', CssClass.SHAPE_STEP);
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
        svg.addEventListener('pointermove', (e) => this._point(e, svg));
        svg.addEventListener('pointerleave', () => this._point(null, svg));
        root.append(name, value, svg, moment, note);
        return {measure, root, svg, value, note, moment, floor, pointer, line, dot};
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
            const [first, last] = [samples[0].step, samples.at(-1).step];
            const step = first + (event.clientX - left) / width * (last - first);
            this._pointed = samples.reduce((best, sample) => (
                Math.abs(sample.step - step) < Math.abs(best - step) ? sample.step : best), samples[0].step);
        }
        this._stale = true;
    }

    /** @param {ReturnType<ShapeCharts['_build']>} chart */
    _draw({measure, svg, value, note, moment, floor, pointer, line, dot}) {
        const {samples} = this._history, text = STRINGS.shape;
        if (samples.length === 0) {
            for (const path of [floor, pointer, line, dot]) path.removeAttribute('d');
            value.textContent = note.textContent = moment.textContent = '';
            return;
        }
        const [first] = samples, last = samples.at(-1);
        const shown = samples.find(({step}) => step === this._pointed) ?? last;
        const [bottom, top] = this._rangeOf(measure), span = last.step - first.step;
        // 0 arriba, 1 abajo
        const depth = (sample) => (top - sample[measure]) / (top - bottom);
        const at = (sample) => {
            const x = span > 0 ? WIDTH * (sample.step - first.step) / span : 0;
            const y = MARGIN + (HEIGHT - 2 * MARGIN) * depth(sample);
            return `${x.toFixed(1)} ${y.toFixed(1)}`;
        };
        setLine(floor, this._floors ? `M0 ${HEIGHT - MARGIN}H${WIDTH}` : '');
        line.setAttribute('d', `M${samples.map(at).join('L')}`);
        // Un tramo de largo cero, con las puntas redondeadas: un punto que no se deforma al estirar el dibujo
        dot.setAttribute('d', `M${at(shown)}h0`);
        setLine(pointer, shown === last ? '' : `M${at(shown).split(' ')[0]} 0V${HEIGHT}`);
        const amount = text.amounts[measure](shown[measure]), told = this._noteOf(measure);
        setText(value, amount);
        if (shown === last) setText(moment, '');
        else this._placeStep(moment, shown.step, (shown.step - first.step) / span, depth(shown));
        setText(note, told);
        svg.setAttribute('aria-label', `${text.names[measure]}: ${amount}. ${told}`);
    }

    /**
     * Escribe el paso señalado al lado de su línea, donde haya más lugar y sin tapar el punto. Va encima del dibujo:
     * si ocupara un renglón, el gráfico se correría de abajo del puntero.
     * @param {HTMLElement} label
     * @param {number} step — de la relajación
     * @param {number} at — 0..1, a lo ancho del gráfico
     * @param {number} depth — ídem, a lo alto: 0 es arriba
     */
    _placeStep(label, step, at, depth) {
        const isLeft = at < 0.5;
        label.textContent = STRINGS.shape.atStep(step);
        label.style.left = isLeft ? `${100 * at}%` : '';
        label.style.right = isLeft ? '' : `${100 * (1 - at)}%`;
        label.style.top = depth < 0.5 ? 'auto' : '0';
        label.style.bottom = depth < 0.5 ? '0' : 'auto';
    }

    /**
     * Lo que abarca un gráfico, de abajo hacia arriba: desde el mínimo.
     * @param {string} measure — ShapeMeasure
     * @returns {number[]}
     */
    _rangeOf(measure) {
        const bottom = this._floors[measure] ?? 0;
        return [bottom, Math.max(bottom + MIN_RANGE, ...this._history.samples.map((sample) => sample[measure]))];
    }

    /**
     * El mismo tramo, o uno más ancho con el mismo centro si no llega a lo menos que abarca un gráfico.
     * @param {number} low
     * @param {number} high
     */
    _widened(low, high) {
        const spare = Math.max(0, MIN_RANGE - (high - low)) / 2;
        return [low - spare, high + spare];
    }

    /** Dónde empezó, y su mínimo. @param {string} measure — ShapeMeasure */
    _noteOf(measure) {
        const text = STRINGS.shape, [first] = this._history.samples;
        return text.note(text.amounts[measure](first[measure]),
            text.floors[measure](this._floors[measure], this._floors.knotted));
    }
}

/**
 * Escribe solo si cambia: volver a poner lo mismo hace que el navegador acomode la página de nuevo.
 * @param {HTMLElement} element
 * @param {string} text
 */
function setText(element, text) {
    if (element.textContent !== text) element.textContent = text;
}

/** Ídem, con una línea del dibujo. @param {SVGPathElement} path @param {string} line — vacía: ninguna */
function setLine(path, line) {
    if (!line) path.removeAttribute('d');
    else if (path.getAttribute('d') !== line) path.setAttribute('d', line);
}
