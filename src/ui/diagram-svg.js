/** DiagramSvg — Un diagrama con sus arcos numerados y sus cruces con letra, para explicarlo. */

import {ArcRole} from '../core/topology/alexander-steps.js';
import {contourOf, diagramOutline} from '../render/diagram-outline.js';
import {colorClass, CssClass, roleClass} from './page.js';
import {STRINGS} from './strings.js';

export const NAMESPACE = 'http://www.w3.org/2000/svg';
/** Medidas respecto del ancho del diagrama. */
const LINE = 0.016, LABEL = 0.027, BESIDE = 0.055, MARGIN = 0.07, BARB = 0.036;
/** Lugar de la flecha sobre su arco; el número va en la mitad. */
const ARROW_AT = 0.78;
/** De cada lado de la punta con el arco, en radianes. */
const BARB_ANGLE = 0.5;
/** Tamaño de las letras, en radios del círculo: la de un cruce, y los números de una cifra o de más. */
const CROSSING_SIZE = 1.6, NUMBER_SIZE = Object.freeze({short: 1.4, long: 1.15});
/** Corte de los arcos, en anchos de línea. */
const GAP_LINES = 2;
/** Del arco a su contorno, en anchos de línea: pasa justo por afuera del círculo del número. */
const CONTOUR_LINES = 2.1;
/** Teclas que hacen lo mismo que un clic. */
export const PRESS_KEYS = Object.freeze(['Enter', ' ']);
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * Nombre de un cruce: A, B… Z, A1, B1…
 * @param {number} k — su índice
 */
export const crossingName = (k) => LETTERS[k % LETTERS.length]
    + (k < LETTERS.length ? '' : Math.floor(k / LETTERS.length));

/**
 * Un SVG vacío para un diagrama.
 * @param {Document} document
 * @param {string} label — qué muestra, para quien no lo ve
 * @returns {SVGSVGElement}
 */
export function createDiagram(document, label) {
    const svg = document.createElementNS(NAMESPACE, 'svg');
    svg.setAttribute('class', CssClass.DIAGRAM);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
    return svg;
}

/**
 * Corte de los arcos para este dibujo, en unidades del nudo.
 * @param {import('../core/knots/knot.js').Knot} knot
 */
export const outlineGap = (knot) => 2 * knot.radius() * LINE * GAP_LINES;

export class DiagramSvg {
    /**
     * @param {SVGSVGElement} svg
     * @param {((arc: number) => void)|null} [onArc] — al tocar un arco; sin ella, no se pueden tocar
     */
    constructor(svg, onArc = null) {
        this._svg = svg;
        this._onArc = onArc;
        this._arcs = [];
        /** Los textos con el número de cada arco. */
        this._numbers = [];
        this._crossings = [];
    }

    /**
     * @param {import('../core/knots/knot.js').Knot} knot
     * @param {import('../core/topology/alexander-steps.js').AlexanderSteps} steps
     */
    draw(knot, steps) {
        const outline = diagramOutline(knot, steps), size = 2 * knot.radius();
        // En SVG la y va hacia abajo
        const flip = ([x, y]) => [x, -y];
        const points = outline.arcs.flat().map(flip);
        const [minX, minY] = [0, 1].map((c) => Math.min(...points.map((p) => p[c])) - MARGIN * size);
        const [maxX, maxY] = [0, 1].map((c) => Math.max(...points.map((p) => p[c])) + MARGIN * size);
        this._svg.setAttribute('viewBox', [minX, minY, maxX - minX, maxY - minY].map((v) => v.toFixed(3)).join(' '));
        this._svg.style.setProperty('--line', String(LINE * size));

        this._labelRadius = LABEL * size;
        this._numbers = [];
        this._arcs = outline.arcs.map((line, k) => {
            const own = line.map(flip), group = this._create('g', {class: CssClass.ARC});
            const [circle, number] = this._label(own[own.length >> 1], String(k + 1), this._labelRadius);
            this._numbers.push(number);
            group.append(this._create('path', {d: path(own)}), this._create('path', {d: arrow(own, BARB * size)}),
                circle, number);
            if (this._onArc) this._makePressable(group, k, own, CONTOUR_LINES * LINE * size);
            return group;
        });
        this._crossings = outline.crossings.map(({at, beside}, k) => {
            const [x, y] = flip([0, 1].map((c) => at[c] + BESIDE * size * beside[c]));
            const text = this._create('text',
                {class: CssClass.CROSSING, x, y, 'font-size': CROSSING_SIZE * LABEL * size});
            text.textContent = crossingName(k);
            return text;
        });
        // Los números, encima de todas las líneas
        this._svg.replaceChildren(...this._arcs, ...this._crossings);
    }

    /**
     * Resalta los arcos de un cruce, o ninguno.
     * @param {number|null} crossing
     * @param {{over: number, right: number, left: number}|null} relation
     */
    focus(crossing, relation) {
        this._svg.classList.toggle(CssClass.FOCUSED, relation !== null);
        this._arcs.forEach((arc, k) => {
            const role = relation && Object.values(ArcRole).find((name) => relation[name] === k);
            arc.setAttribute('class', role ? `${CssClass.ARC} ${roleClass(role)}` : CssClass.ARC);
        });
        this._crossings.forEach((text, k) => text.classList.toggle(CssClass.CURRENT, k === crossing));
    }

    /**
     * Pinta los arcos y marca los cruces que no cumplen la regla.
     * @param {(number|null)[]} colors — por arco; null: sin pintar
     * @param {boolean[]} wrong — por cruce
     */
    paint(colors, wrong) {
        this._arcs.forEach((arc, k) => {
            arc.setAttribute('class', colors[k] === null ? CssClass.ARC : `${CssClass.ARC} ${colorClass(colors[k])}`);
            arc.setAttribute('aria-label', STRINGS.theory.arc(k + 1, colors[k]));
        });
        this._markWrong(wrong);
    }

    /**
     * Escribe en cada arco un número en lugar del suyo, con un color de la rueda, y marca los cruces que no cumplen.
     * @param {number[]} values — por arco, de 0 a modulus − 1
     * @param {number} modulus
     * @param {boolean[]} wrong — por cruce
     */
    showValues(values, modulus, wrong) {
        this._arcs.forEach((arc, k) => {
            const content = String(values[k]);
            arc.setAttribute('class', `${CssClass.ARC} ${CssClass.VALUED}`);
            arc.style.setProperty('--turn', String(values[k] / modulus));
            arc.setAttribute('aria-label', STRINGS.theory.automaton.arc(k + 1, values[k]));
            this._numbers[k].textContent = content;
            this._numbers[k].setAttribute('font-size', String(numberSize(content) * this._labelRadius));
        });
        this._markWrong(wrong);
    }

    /** @param {boolean[]} wrong — por cruce */
    _markWrong(wrong) {
        this._crossings.forEach((text, k) => text.classList.toggle(CssClass.WRONG, wrong[k]));
    }

    /**
     * Hace que un arco responda al mouse y al teclado.
     * @param {SVGGElement} group
     * @param {number} arc
     * @param {number[][]} points — xy de cada punto
     * @param {number} distance — hasta el contorno que lo señala cuando tiene el foco
     */
    _makePressable(group, arc, points, distance) {
        group.prepend(this._create('path', {class: CssClass.HIT, d: path(points)}),
            this._create('path', {class: CssClass.CONTOUR, d: `${path(contourOf(points, distance))}Z`}));
        group.setAttribute('role', 'button');
        group.setAttribute('tabindex', '0');
        group.addEventListener('click', () => this._onArc(arc));
        group.addEventListener('keydown', (event) => {
            if (!PRESS_KEYS.includes(event.key)) return;
            // La barra espaciadora desplaza la página
            event.preventDefault();
            this._onArc(arc);
        });
    }

    /**
     * Un texto dentro de un círculo.
     * @param {number[]} at — xy del centro
     * @param {string} content
     * @param {number} radius
     */
    _label([x, y], content, radius) {
        const text = this._create('text',
            {x, y, 'font-size': numberSize(content) * radius});
        text.textContent = content;
        return [this._create('circle', {cx: x, cy: y, r: radius}), text];
    }

    /**
     * Crea un elemento SVG.
     * @param {string} name
     * @param {Object<string, string|number>} attributes
     */
    _create(name, attributes) {
        const element = this._svg.ownerDocument.createElementNS(NAMESPACE, name);
        for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
        return element;
    }
}

/**
 * Tamaño de un número, en radios de su círculo.
 * @param {string} content
 */
const numberSize = (content) => (content.length > 1 ? NUMBER_SIZE.long : NUMBER_SIZE.short);

/**
 * Atributo `d` de una línea quebrada.
 * @param {number[][]} points — xy de cada punto
 */
function path(points) {
    return points.map(([x, y], k) => `${k ? 'L' : 'M'}${x.toFixed(3)} ${y.toFixed(3)}`).join('');
}

/**
 * Atributo `d` de la punta de flecha que marca el sentido de un arco.
 * @param {number[][]} points — los del arco
 * @param {number} size — largo de cada lado de la punta
 */
function arrow(points, size) {
    const k = Math.max(1, Math.round(ARROW_AT * (points.length - 1)));
    const [x, y] = points[k], angle = Math.atan2(y - points[k - 1][1], x - points[k - 1][0]);
    const barb = (turn) => [x - size * Math.cos(angle + turn), y - size * Math.sin(angle + turn)];
    return path([barb(BARB_ANGLE), [x, y], barb(-BARB_ANGLE)]);
}
