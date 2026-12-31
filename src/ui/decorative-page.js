/**
 * DecorativePage — Los nudos de adorno: cada uno con su forma de siempre, hasta que se lo suelta y se acomoda.
 *
 * Usa la misma relajación que el simulador, así que el nudo no puede cambiar: lo que queda es lo que había debajo.
 */

import {Relaxer, Repulsion} from '../core/dynamics/relaxer.js';
import {DECORATIVE_RADIUS, DecorativeKnot, decorativeKnot, raiseDecorative} from '../core/knots/decorative.js';
import {topologyOf} from '../core/knots/drawing.js';
import {identify} from '../core/knots/identify.js';
import {redraw} from '../core/knots/redraw.js';
import {Pacer} from '../core/pace.js';
import {KnotRenderer} from '../render/knot-renderer.js';
import {OrbitCamera} from '../render/orbit-camera.js';
import {DecorativeId, findElement, OptionGroup, optionsOf} from './page.js';
import {STRINGS} from './strings.js';
import {readTheme, watchTheme} from './theme.js';
import {turnWithPointer} from './turn-with-pointer.js';

/** @enum {string} — en qué anda la cuerda: las claves de STRINGS.decorative.states */
export const State = Object.freeze({DRAWN: 'drawn', CLOSING: 'closing', LOOSENING: 'loosening', SETTLED: 'settled'});

/** Pasos de la relajación por segundo. En un equipo lento la cuerda va más despacio, pero la página responde. */
const STEPS_PER_SECOND = 300, FRAME_BUDGET_MS = 11;
/** Un cuadro que tardó más que esto no se recupera: al volver a la pestaña, la cuerda daría un salto. */
const MAX_FRAME_MS = 34;
/** Con qué repulsión se acomoda: la del simulador, que conserva mejor el dibujo. */
const GENTLE = Object.freeze({repulsion: Repulsion.NEAR, strength: 1});
/** La que alcanza más lejos, y más fuerte: con la otra, los lazos del Bowen se quedan apretados en las esquinas. */
const OPENING = Object.freeze({repulsion: Repulsion.FAR, strength: 3});
/** @param {string} name — DecorativeKnot @returns {{repulsion: string, strength: number}} */
export const releaseOf = (name) => (name === DecorativeKnot.BOWEN ? OPENING : GENTLE);
/** Los que se siguen mejor con la cuerda de varios colores: pasa muchas veces por el mismo lugar. */
const COLORED = new Set([DecorativeKnot.PAN_CHANG, DecorativeKnot.MONKEYS_FIST]);
/** Ya está quieta: nada se mueve más que esto en un paso, en lados. Y a más tardar, a estos pasos. */
export const STILL = 2e-4, MOST_STEPS = 3600;
/** Lo que tardan en unirse las puntas. */
const CLOSING_MS = 900;
/** Parte del corrimiento que se corrige en cada paso, para que siga en el medio. */
const CENTERING = 0.02;
/** Casi de frente, como se los dibuja, pero que se note que es una cuerda. */
const FRONT_VIEW = Object.freeze({yaw: -0.22, pitch: 0.16});
/** Quien pide menos movimiento en su sistema ve las puntas ya unidas. */
const LESS_MOTION = '(prefers-reduced-motion: reduce)';

/** Lo que tiene un dibujo del simulador y acá no se usa. Ver KnotStyle (render/knot-renderer.js). */
const PLAIN = Object.freeze({
    radius: DECORATIVE_RADIUS, opacity: 1, colorAlong: false, beads: false, ribbon: null, travelled: null, inside: null,
    closeUp: false, trail: false, orientation: false, arrowSize: 1, pins: [], wallOpacity: 1, diagram: null,
    seifertOpacity: 1, highlight: null, scale: null,
});

export class DecorativePage {
    /** @param {Document} document — decorative-knots.html */
    constructor(document) {
        this._document = document;
        this._window = document.defaultView;
        const find = (id) => findElement(document, id);
        this._canvas = find(DecorativeId.CANVAS);
        this._stateText = find(DecorativeId.STATE);
        this._detail = find(DecorativeId.DETAIL);
        this._release = find(DecorativeId.RELEASE);
        this._leads = find(DecorativeId.LEADS);
        this._bights = find(DecorativeId.BIGHTS);
        this._options = optionsOf(document, OptionGroup.DECORATIVE_KNOT);
        this._camera = new OrbitCamera();
        this._pacer = new Pacer();
        this._lastFrame = 0;
        /** La parte de la cuerda que se ve: menos de 1, si tiene puntas. */
        this._shown = 1;
        /** @type {string} — State */
        this.state = State.DRAWN;
    }

    start() {
        this._renderer = new KnotRenderer(this._canvas);
        this._paint();
        watchTheme(this._document, () => this._paint());
        for (const option of this._options) option.addEventListener('change', () => this._choose());
        for (const slider of [this._leads, this._bights]) slider.addEventListener('input', () => this._begin());
        this._release.addEventListener('click', () => {
            if (this.state === State.DRAWN) this._letGo();
            else this._begin();
        });
        turnWithPointer(this._canvas, this._camera);
        this._choose();
        this._window.requestAnimationFrame((time) => this._onFrame(time));
    }

    /** Muestra el nudo elegido, de frente. */
    _choose() {
        this.name = this._options.find(({checked}) => checked).value;
        const {name, origin} = STRINGS.decorative.knots[this.name], find = (id) => findElement(this._document, id);
        find(DecorativeId.NAME).textContent = name;
        find(DecorativeId.ORIGIN).textContent = origin;
        this._canvas.ariaLabel = name;
        find(DecorativeId.TURKS_HEAD).hidden = this.name !== DecorativeKnot.TURKS_HEAD;
        this._camera.recenter();
        Object.assign(this._camera, FRONT_VIEW);
        this._begin();
    }

    /** Lo arma con su forma de siempre. */
    _begin() {
        const weave = {leads: this._leads.valueAsNumber, bights: this._bights.valueAsNumber};
        this._decorative = decorativeKnot(this.name, weave);
        this.knot = raiseDecorative(this._decorative);
        this._shown = this._decorative.shown;
        this._renderer.setKnot(this.knot);
        this._radius = this._visibleRadius();
        this._isNew = true;
        this._describe(weave);
        this._enter(State.DRAWN);
    }

    /**
     * Qué nudo es, y a dónde llevan los enlaces.
     * @param {{leads: number, bights: number}} weave — de la cabeza de turco
     */
    _describe(weave) {
        const {id: drawnId, drawing} = this._decorative, find = (element) => findElement(this._document, element);
        // Los que se arman en el espacio se dibujan recién ahora, si no están demasiado enredados
        const id = drawing ? drawnId : redraw(this.knot)?.id, open = find(DecorativeId.OPEN);
        open.hidden = !id;
        if (id) open.hash = id;
        // Uno con demasiados cruces para el simulador tampoco está en las tablas
        const known = drawnId && knownKnot(drawing), link = find(DecorativeId.KNOWN_LINK);
        find(DecorativeId.KNOWN).hidden = !known;
        if (known) {
            link.hash = known.id;
            link.textContent = known.symbol;
        }
        if (this.name !== DecorativeKnot.TURKS_HEAD) return;
        find(DecorativeId.WEAVE).textContent = STRINGS.decorative.weave({
            ...weave, ropes: drawing.curves.length, crossings: drawing.crossings.length,
        });
    }

    /** Suelta la cuerda. Si tiene puntas, antes se unen. */
    _letGo() {
        const isCalm = this._window.matchMedia(LESS_MOTION).matches;
        if (this._shown < 1 && !isCalm) this._enter(State.CLOSING);
        else this._relax();
    }

    _relax() {
        this._shown = 1;
        const {repulsion, strength} = releaseOf(this.name);
        this._relaxer = new Relaxer(this.knot);
        this._relaxer.repulsion = repulsion;
        this._relaxer.repulsionStrength = strength;
        this._relaxer.diameter = 2 * DECORATIVE_RADIUS;
        this._steps = 0;
        this._enter(State.LOOSENING);
    }

    /** @param {string} state — State */
    _enter(state) {
        this.state = state;
        const texts = STRINGS.decorative, isDrawn = state === State.DRAWN, hasEnds = this._shown < 1;
        this._stateText.textContent = texts.states[state];
        this._detail.textContent = isDrawn ? texts.drawn[hasEnds ? 'ends' : 'closed'] : texts.knots[this.name].inside;
        this._release.textContent = isDrawn ? texts.release : texts.restore;
    }

    /** @param {number} time — milisegundos */
    _onFrame(time) {
        this._window.requestAnimationFrame((next) => this._onFrame(next));
        const elapsed = Math.min(MAX_FRAME_MS, time - this._lastFrame);
        this._lastFrame = time;
        // En la ventana de la app, la página queda cargada aunque no se vea
        if (this._canvas.clientWidth === 0) return;
        this.advance(elapsed);
        this.draw();
    }

    /** @param {number} elapsed — milisegundos */
    advance(elapsed) {
        if (this.state === State.CLOSING) {
            this._shown = Math.min(1, this._shown + (1 - this._decorative.shown) * elapsed / CLOSING_MS);
            if (this._shown === 1) this._relax();
        } else if (this.state === State.LOOSENING) this._loosen(elapsed);
        else return;
        this._radius = this._visibleRadius();
    }

    /** @param {number} elapsed — milisegundos */
    _loosen(elapsed) {
        const start = performance.now(), {knot, _relaxer: relaxer} = this;
        for (let left = this._pacer.due(elapsed * STEPS_PER_SECOND / 1000); left > 0; left--) {
            relaxer.step();
            knot.move(knot.middle.map((v) => -CENTERING * v));
            this._steps++;
            if (relaxer.lastMovement < STILL || this._steps >= MOST_STEPS) {
                this._enter(State.SETTLED);
                return;
            }
            if (performance.now() - start > FRAME_BUDGET_MS) break;
        }
    }

    draw() {
        const camera = this._camera, theme = this._theme;
        this._renderer.resize();
        camera.aspect = this._canvas.clientWidth / Math.max(1, this._canvas.clientHeight);
        camera.follow(this._radius, this._isNew);
        this._isNew = false;
        this._renderer.render(camera, {
            ...PLAIN, colors: theme.strands, arcColors: theme.arcs, seifertColors: theme.seifert,
            signColors: theme.signs, arrow: theme.arrow, paintedArrow: theme.paintedArrow, marble: theme.marble,
            background: theme.background, wall: theme.wall, grid: theme.grid, shown: this._shown,
            colorAlong: COLORED.has(this.name),
        });
    }

    /** Del origen a lo más lejano que se ve, con el grosor de la cuerda. */
    _visibleRadius() {
        const {positions: p, components: [{count}], vertexCount} = this.knot, end = Math.ceil(this._shown * count);
        let most = 0;
        for (let i = 0; i < vertexCount; i++) {
            if (i >= end && i < count) continue;
            most = Math.max(most, Math.hypot(p[3 * i], p[3 * i + 1], p[3 * i + 2]));
        }
        return most + DECORATIVE_RADIUS;
    }

    _paint() {
        this._theme = readTheme(this._document);
    }
}

/**
 * El nudo o el enlace de las tablas que es un dibujo, si hay uno solo con sus polinomios. Salvo al Bowen, a estos
 * dibujos no les sobra ningún cruce: tiene que ser uno con esa misma cantidad.
 * @param {import('../core/knots/drawing.js').Drawing} drawing
 * @returns {import('../core/knots/encyclopedia.js').EncyclopediaEntry|null}
 */
export function knownKnot(drawing) {
    const [{entries, others}, ...rest] = identify(drawing.curves.length, topologyOf(drawing));
    return rest.length === 0 && others.length === 0 && entries.length === 1 ? entries[0] : null;
}
