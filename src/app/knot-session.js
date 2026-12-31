/**
 * KnotSession — El nudo en pantalla: estado y reglas, sin DOM ni WebGL.
 *
 * Carga el nudo, elige qué está haciendo (ver knot-modes.js) y mide si sigue siendo el mismo.
 */

import {DEFAULT_INERTIA, Repulsion} from '../core/dynamics/relaxer.js';
import {AreaCount} from '../core/geometry/average-crossings.js';
import {totalTurns} from '../core/geometry/curvature.js';
import {rotateVectors} from '../core/geometry/rotation.js';
import {finish} from '../core/gradual.js';
import {buildKnot} from '../core/knots/catalog.js';
import {findEntry, minimumCrossings} from '../core/knots/entries.js';
import {redraw} from '../core/knots/redraw.js';
import {alexanderPolynomial, gradualAlexander, knotDeterminant} from '../core/topology/alexander.js';
import {arcPresentation} from '../core/topology/arc-presentation.js';
import {threeColorings} from '../core/topology/coloring.js';
import {naturalModulus} from '../core/topology/equilibrium.js';
import {changeCrossing} from '../core/topology/crossing-change.js';
import {joinCrossing, joinedKnot} from '../core/topology/crossing-join.js';
import {gradualSimplestView, linkingNumbers, simplestView} from '../core/topology/crossings.js';
import {genusBound} from '../core/topology/seifert-surface.js';
import {CrossingChange, FourTurning, Phase, Relaxation, Untangling} from './knot-modes.js';

/**
 * Para que se separen las cuerdas que quedaron sueltas: con la repulsión cercana, una banda doblada sigue abrazando a
 * otra aunque ya nada la sostenga. Los pasos son los máximos: las del catálogo tardan menos de la mitad.
 */
const LOOSENING = Object.freeze({
    repulsion: Repulsion.FAR, repulsionStrength: 4, inertia: 0.98, shake: 0.05, waveAmplitude: 0,
});
const LOOSENING_STEPS = 4000;

/** Al tomar la cuerda, a cuántos lados de un punto fijo se toma ese punto. */
const PIN_REACH = 2;
/** Cuánto hay que llevar la cuerda para que sea un tirón y no un toque, en lados. */
const TOUCH_REACH = 0.5;

/**
 * Con qué sigue la sesión después de cambiar un cruce.
 * @typedef {Object} Next
 * @property {import('../core/knots/entries.js').ChangedEntry} entry
 * @property {number[]} pins — vértices fijos
 * @property {number[]} ropes — ver KnotSession.ropes
 * @property {(changed: import('../core/knots/knot.js').Knot) => import('../core/knots/knot.js').Knot} finish — del
 *   último cuadro, el nudo que queda
 */

export class KnotSession {
    constructor() {
        this.entry = null;
        /** Cuadros de 1/60 s que lleva avanzados, con decimales. */
        this.elapsed = 0;
        /** Ejes propios del nudo, uno detrás de otro: giran con él. */
        this.frame = identity();
        /** @type {Relaxation|null} siempre está, aunque se vea otra cosa: tiene el nudo al que se vuelve */
        this._relaxation = null;
        /** @type {FourTurning|null} */
        this._four = null;
        /** @type {Untangling|null} */
        this._untangling = null;
        /** @type {CrossingChange|null} */
        this._change = null;
        /** Con qué sigue cuando termine. @type {Next|null} */
        this._next = null;
        /** Hay cuerdas sueltas que todavía no se separaron. */
        this._loosening = false;
        /** Por cuerda, cuál era en el nudo que se cargó: así conserva su color. @type {number[]} */
        this.ropes = [];
        this._relaxing = true;
        this._pinning = false;
        /** @type {number|null} */
        this._floor = null;
        this._bounds = Infinity;
        /** Desde dónde se empezó a tirar, y si ya se llevó la cuerda a otro lado. */
        this._pullStart = null;
        this._dragged = false;
        /** @type {import('./knot-modes.js').Rope} */
        this._rope = {
            repulsion: Repulsion.NEAR, repulsionStrength: 1, diameter: 0, inertia: DEFAULT_INERTIA, shake: 0,
            gravity: 0, waveAmplitude: 0, waveLength: 20, wavePeriod: 240, wavePulses: 1, waveSingle: false,
        };
        this._reference = [];
        /** @type {import('../core/topology/arc-presentation.js').ArcPresentation|null} */
        this._arcs = null;
    }

    /** Lo que está haciendo. @returns {import('./knot-modes.js').KnotMode|null} */
    get _mode() {
        return this._change ?? this._four ?? this._untangling ?? this._relaxation;
    }

    /** El nudo a la vista. Es distinto del que se relaja solo en 4D, girando o desatándose. */
    get knot() {
        return this._mode?.knot ?? null;
    }

    get restingKnot() {
        return this._relaxation?.knot ?? null;
    }

    /**
     * El nudo del que hablan los datos y la superficie. Girando en 4D es el que gira, y no su proyección, que cambia y
     * vuelve. Desatándose es la proyección: lo que interesa es ver cómo deja de ser el mismo.
     */
    get studiedKnot() {
        return this._untangling ? this.knot : this.restingKnot;
    }

    get phase() {
        const phase = this._mode.phase(this._relaxing);
        return this._loosening && this.graspable && phase === Phase.RELAXING ? Phase.LOOSENING : phase;
    }

    /** Hay algo que simular. */
    get active() {
        return this._mode.active(this._relaxing);
    }

    /** Pasos simulados: los de la relajación, o los que lleva desatándose. */
    get steps() {
        return this._untangling?.untangler.steps ?? this._relaxation.steps;
    }

    get relaxing() {
        return this._relaxing;
    }

    /** @param {boolean} value */
    set relaxing(value) {
        this._relaxing = value;
        this._relaxation?.wake();
    }

    get repulsion() {
        return this._rope.repulsion;
    }

    /** @param {string} value — Repulsion */
    set repulsion(value) {
        this.adjustRope({repulsion: value});
    }

    /** Grosor de la cuerda, en lados. */
    get diameter() {
        return this._rope.diameter;
    }

    /** @param {number} value */
    set diameter(value) {
        this.adjustRope({diameter: value});
    }

    /**
     * Cambia cómo se comporta la cuerda. Si algo es distinto, vuelve a acomodarse: más gruesa, por ejemplo, sus hebras
     * tienen que hacerse lugar.
     * @param {Partial<import('./knot-modes.js').Rope>} changes
     */
    adjustRope(changes) {
        if (Object.entries(changes).every(([name, value]) => this._rope[name] === value)) return;
        Object.assign(this._rope, changes);
        this._relaxation?.wake();
    }

    /**
     * Aparta lo que hay, para mostrar otros nudos por un rato.
     * @returns {() => void} lo deja todo como estaba
     */
    setAside() {
        // Cargar otro no cambia nada por dentro, salvo la cuerda: pone objetos nuevos
        const kept = {...this, _rope: {...this._rope}};
        return () => Object.assign(this, kept);
    }

    /**
     * Carga un nudo, desde su forma inicial.
     * @param {string} id — de findEntry()
     */
    load(id) {
        const entry = findEntry(id);
        if (!entry) throw new Error(`Nudo desconocido: ${id}`);
        this.entry = entry;
        this.frame = identity();
        this._four = null;
        this._untangling = null;
        this._floor = null;
        this._bounds = Infinity;
        this._start(buildKnot(entry));
        this.ropes = this.knot.components.map((_, c) => c);
    }

    /**
     * Empieza a relajar un nudo.
     * @param {import('../core/knots/knot.js').Knot} knot
     * @param {Iterable<number>} [pins] — vértices fijos
     */
    _start(knot, pins = []) {
        this._change = null;
        this._loosening = false;
        this._relaxation = new Relaxation(knot, pins);
        this._relaxation.floor = this._floor;
        this._relaxation.bounds = this._bounds;
        this._reference = alexanderPolynomial(knot);
        // Al relajarse sigue siendo el mismo nudo: alcanza con una, y así no cambia sola
        this._arcs = arcPresentation(knot);
    }

    // ─── Cambiar un cruce ─────────────────────────────────────────────────

    /** Una hebra está atravesando a otra, o yendo a unirse con ella. */
    get changing() {
        return this._change !== null;
    }

    /**
     * Empieza a pasar por abajo la hebra que iba por arriba. Mientras se la ve pasar, `entry` es el nudo de antes.
     * @param {number[]} direction — hacia el observador
     * @param {import('../core/topology/crossings.js').Crossing} crossing — de findCrossings() en esa dirección
     * @returns {boolean} false si no hay lugar, o si quedaría tan enredado que no se sabría qué nudo es
     */
    changeCrossing(direction, crossing) {
        if (!this.graspable) return false;
        this.release();
        const knot = this.restingKnot, positions = changeCrossing(knot, direction, crossing);
        if (!positions) return false;
        const changed = knot.clone();
        changed.positions.set(positions);
        if (this.pins.size === 0 && this._floor === null) changed.center();
        const next = redraw(changed);
        if (!next) return false;
        const {_changes: changes} = this;
        this._next = {
            entry: {...next, changes: {...changes, count: changes.count + 1}},
            pins: [...this.pins], ropes: this.ropes, finish: (last) => last,
        };
        this._change = new CrossingChange(knot, changed);
        return true;
    }

    /**
     * Empieza a acercar las dos hebras de un cruce, para unir las puntas de una con las de la otra. Puede quedar una
     * cuerda más, o una menos. Mientras se acercan, `entry` es el nudo de antes.
     * @param {number[]} direction — hacia el observador
     * @param {import('../core/topology/crossings.js').Crossing} crossing — de findCrossings() en esa dirección
     * @param {string} turn — Turn: hacia dónde dobla la de arriba
     * @returns {boolean} como en changeCrossing()
     */
    joinCrossing(direction, crossing, turn) {
        if (!this.graspable) return false;
        this.release();
        const join = joinCrossing(this.restingKnot, direction, crossing, turn);
        if (!join) return false;
        const changed = join.knot.clone();
        changed.positions.set(join.positions);
        if (this.pins.size === 0 && this._floor === null) changed.center();
        const {knot: joined, placeOf} = joinedKnot(changed.positions, join.ropes), next = redraw(joined);
        if (!next) return false;
        const {_changes: changes} = this;
        this._next = {
            entry: {...next, changes: {...changes, joined: changes.joined + 1}},
            pins: [...this.pins].map((pin) => placeOf.get(join.placeOf(pin))),
            ropes: this._ropesAfter(join),
            finish: ({positions}) => joinedKnot(positions, join.ropes).knot,
        };
        this._change = new CrossingChange(join.knot, changed);
        return true;
    }

    /**
     * De qué color sigue cada cuerda: la que se parte se lo deja a la primera de las dos, y la otra lleva uno libre.
     * @param {import('../core/topology/crossing-join.js').Join} join
     */
    _ropesAfter({knot: {componentOf}, ropes}) {
        const sources = ropes.map(([vertex]) => this.ropes[componentOf[vertex]]);
        const taken = new Set(sources);
        return sources.map((rope, k) => {
            if (sources.indexOf(rope) === k) return rope;
            let free = 0;
            while (taken.has(free)) free++;
            taken.add(free);
            return free;
        });
    }

    /** Lo que se le hizo al nudo desde que se cargó. @returns {import('../core/knots/entries.js').KnotChanges} */
    get _changes() {
        return this.entry.changes ?? {from: this.entry, count: 0, joined: 0, removed: 0};
    }

    /** El cruce ya cambió: sigue desde ahí con el nudo nuevo. */
    _finishChange() {
        if (!this._change) return;
        const {entry, pins, ropes, finish} = this._next, parted = ropes.length > this.ropes.length;
        this.entry = entry;
        this.ropes = ropes;
        this._start(finish(this._change.changed), pins);
        // Una cuerda que se partió puede dejar partes que ya nada une
        this._loosening = parted && hasLoose(entry);
    }

    /**
     * Recién cambiado, puede tener demasiados cruces para saber con seguridad qué nudo es. Al acomodarse le quedan
     * menos: entonces se vuelve a mirar, y si se sabe más, cambia `entry`.
     */
    identifyAgain() {
        const {changes, identity: pieces} = this.entry;
        if (!changes || !this.graspable || pieces.every(({certain}) => certain)) return;
        const {length} = simplestView(this.restingKnot).crossings;
        if (length >= this.entry.drawing.crossings.length) return;
        const next = redraw(this.restingKnot);
        if (!next) return;
        this.entry = {...next, changes};
        if (this._loosening && !hasLoose(next)) this._stopLoosening();
    }

    // ─── Quitar una cuerda ────────────────────────────────────────────────

    /**
     * Las demás quedan donde estaban y, si están sueltas, empiezan a separarse.
     * @param {number} index — de la cuerda
     * @returns {boolean} false si es la única, o si quedaría tan enredado que no se sabría qué enlace es
     */
    removeRope(index) {
        if (!this.graspable || this.knot.components.length < 2) return false;
        this.release();
        const {start, count: gone} = this.knot.components[index];
        const pins = [...this.pins].filter((pin) => pin < start || pin >= start + gone)
            .map((pin) => (pin < start ? pin : pin - gone));
        const rest = this.restingKnot.without(index);
        if (pins.length === 0 && this._floor === null) rest.center();
        const next = redraw(rest);
        if (!next) return false;
        const {_changes: changes} = this;
        this.entry = {...next, changes: {...changes, removed: changes.removed + 1}};
        this.ropes = this.ropes.filter((_, c) => c !== index);
        this._start(rest, pins);
        this._loosening = hasLoose(next);
        this._relaxing = true;
        return true;
    }

    _stopLoosening() {
        this._loosening = false;
        this._relaxation.wake();
    }

    // ─── Arrastre ─────────────────────────────────────────────────────────

    /** Se puede tirar de la cuerda: en 4D, lo que se ve es solo la proyección. */
    get graspable() {
        return this._mode === this._relaxation;
    }

    get grabbedVertex() {
        return this._relaxation.grabbedVertex;
    }

    /**
     * Empieza a tirar de un vértice, o cambia hacia dónde.
     * @param {number} vertex
     * @param {number[]} target — xyz
     */
    grab(vertex, target) {
        if (!this.graspable) return;
        if (this.grabbedVertex === null) {
            this._pullStart = target;
            this._dragged = false;
            vertex = this._pinNear(vertex) ?? vertex;
        }
        this._dragged ||= distance(target, this._pullStart) > TOUCH_REACH;
        this._relaxation.grab(vertex, target);
    }

    /** La suelta, sin fijar nada. */
    release() {
        this._relaxation.release();
    }

    /** La suelta quien tiraba de ella. Si se están fijando puntos, queda ahí; con solo tocar uno fijo, se libera. */
    drop() {
        const vertex = this.grabbedVertex;
        if (vertex === null) return;
        const frees = this._pinning && !this._dragged && this.pins.has(vertex);
        if (frees) this._relaxation.unpin(vertex);
        else if (this._pinning) this._relaxation.pin(vertex);
        this.release();
    }

    // ─── Puntos fijos ─────────────────────────────────────────────────────

    /** Lo que se suelta queda fijo. */
    get pinning() {
        return this._pinning;
    }

    /** @param {boolean} on — al apagarlo se liberan todos */
    set pinning(on) {
        this._pinning = on;
        if (!on) for (const pin of [...this.pins]) this._relaxation.unpin(pin);
    }

    /** Los vértices fijos del nudo en reposo. @returns {ReadonlySet<number>} */
    get pins() {
        return this._relaxation?.pins ?? NO_PINS;
    }

    /** El punto fijo que está al lado de un vértice, o null. @param {number} vertex */
    _pinNear(vertex) {
        const {components, componentOf} = this.knot, {start, count} = components[componentOf[vertex]];
        const gap = (pin) => Math.min(Math.abs(pin - vertex), count - Math.abs(pin - vertex));
        return [...this.pins].filter((pin) => pin >= start && pin < start + count && gap(pin) <= PIN_REACH)
            .sort((a, b) => gap(a) - gap(b))[0] ?? null;
    }

    // ─── Movimiento ───────────────────────────────────────────────────────

    /**
     * Distancia del centro a las paredes: la cuerda no las pasa.
     * @param {number} distance — cada nudo empieza sin ellas
     */
    set bounds(distance) {
        if (distance === this._bounds) return;
        this._bounds = distance;
        this._relaxation.bounds = distance;
    }

    /** Altura del piso, hacia el que cae el nudo; null si flota. */
    get floor() {
        return this._floor;
    }

    /** @param {number|null} height — cada nudo empieza sin piso */
    set floor(height) {
        this._floor = height;
        this._relaxation.floor = height;
    }

    /** Está volviendo al centro: se apagó la gravedad, o se liberó el último punto fijo. */
    get gliding() {
        return this.graspable && this._relaxation.gliding;
    }

    /** En 4D se gira alrededor del centro: el nudo deja el piso. Con puntos fijos, queda donde está. */
    _leaveFloor() {
        if (this._floor === null && !this._relaxation.gliding) return;
        this.floor = null;
        this._relaxation.arrive();
    }

    /**
     * Gira el nudo alrededor de su centro.
     * @param {number[]} axis — unitario, en los ejes de la escena
     * @param {number} angle — radianes
     */
    rotate(axis, angle) {
        rotateVectors(this.frame, axis, angle);
        this._relaxation.rotate(axis, angle);
        if (!this.graspable) this._mode.rotate(axis, angle);
    }

    /**
     * Avanza hasta `maxSteps` pasos o hasta que `now()` pase `deadline`.
     * @param {number} maxSteps
     * @param {number} deadline
     * @param {{now?: () => number, frames?: number}} [options] — `frames`: cuántos cuadros de 1/60 s vale, para lo que
     *   no va por pasos
     */
    advance(maxSteps, deadline, {now = () => performance.now(), frames = 1} = {}) {
        const loosening = this._loosening && this.graspable;
        this.elapsed += frames;
        if (this.active) this._mode.advance({maxSteps, deadline, now, frames}, this._relaxing, this._ropeNow);
        if (loosening && this.steps >= LOOSENING_STEPS) this._stopLoosening();
        if (this._change?.done) this._finishChange();
    }

    /** El nudo en reposo y cómo se relaja. @returns {Relaxation|null} */
    get relaxation() {
        return this._relaxation;
    }

    /** Puede ir en otro hilo. Separar cuerdas sueltas no, porque lleva azar; ni lo que no es relajarse. */
    get canLeave() {
        return this.graspable && !this._loosening;
    }

    /** La cuerda como se la está simulando. @returns {import('./knot-modes.js').Rope} */
    get _ropeNow() {
        return this._loosening && this.graspable ? {...this._rope, ...LOOSENING} : this._rope;
    }

    // ─── Diagnóstico ──────────────────────────────────────────────────────

    /** De dónde se tira del nudo en reposo, y hacia dónde; null si nadie lo hace. Ver Relaxation.applied. */
    get pull() {
        return this._relaxation.applied.pull;
    }

    /** En qué paso se aplicó lo último que hizo la mano. */
    get touchedAt() {
        return this._relaxation.touchedAt;
    }

    /** Ver Relaxer.effort. */
    get effort() {
        return this._relaxation.effort;
    }

    /** Todo lo que decide cómo se mueve la cuerda, además de la mano. */
    get setup() {
        return {
            relaxing: this._relaxing, floor: this._floor, bounds: this._bounds,
            pins: this._relaxation.applied.pins, rope: {...this._ropeNow},
        };
    }

    /** El estado completo de la relajación: ver Relaxation.save(). */
    save() {
        return this._relaxation.save();
    }

    // ─── Cuatro dimensiones ───────────────────────────────────────────────

    /** El giro en 4D, en los ejes del nudo; null si no está girando. */
    get four() {
        return this._four?.turn ?? null;
    }

    /** Lo que lo desata en 4D; null si no se está desatando. */
    get untangler() {
        return this._untangling?.untangler ?? null;
    }

    /**
     * Entra en 4D con el nudo quieto como está, o vuelve a él.
     * @param {boolean} on
     */
    setFour(on) {
        if (on === (this._four !== null)) return;
        this._finishChange();
        this._four = null;
        if (!on) return;
        this._untangling = null;
        this.release();
        this._leaveFloor();
        this._four = new FourTurning(this.restingKnot, this.frame);
    }

    /**
     * Empieza a desatar en 4D una copia del nudo, o vuelve a él como estaba.
     * @param {boolean} on
     */
    setUntangling(on) {
        if (on === (this._untangling !== null)) return;
        this._finishChange();
        this._untangling = null;
        if (!on) return;
        this._four = null;
        this.release();
        this._leaveFloor();
        this._untangling = new Untangling(this.restingKnot);
        this._relaxing = true;
    }

    /** Radianes, de 0 a 2π; 0 si no está girando en 4D. */
    get fourAngle() {
        return this._four?.angle ?? 0;
    }

    /** @param {number} angle */
    set fourAngle(angle) {
        if (this._four) this._four.angle = angle;
    }

    // ─── Medidas ──────────────────────────────────────────────────────────

    /** Lo mínimo que puede valer el género de una superficie que lo tenga de borde; null si no se sabe. */
    get genusBound() {
        if (this._untangling) return null;   // lo que se ve va cambiando de nudo
        return genusBound(this._reference, this.knot.components.length);
    }

    /**
     * Empieza a medir cuánto le falta a la cuerda para estar ordenada, como está ahora: los cruces promedio y el
     * enroscamiento quedan por contar. null si no se está acomodando: en 4D cambia por otra cosa.
     * @returns {{step: number, turns: number, areas: AreaCount}|null}
     */
    startShape() {
        if (!this.graspable) return null;
        return {step: this.steps, turns: totalTurns(this.knot), areas: new AreaCount(this.knot)};
    }

    /** El N de los números en equilibrio: ver naturalModulus(). null en 4D y mientras cambia un cruce. */
    get modulus() {
        return this.graspable ? naturalModulus(knotDeterminant(this._reference)) : null;
    }

    /** Lo menos que pueden dar esas medidas en este nudo. @returns {import('../ui/shape-charts.js').ShapeFloors} */
    get shapeFloors() {
        const crossings = minimumCrossings(this.entry), {length} = this.restingKnot.components;
        // Cada curva cerrada da al menos una vuelta; si está anudada, más de dos (Fáry–Milnor)
        const knotted = length === 1 && (crossings > 0 || this._reference.length > 1);
        return {crossings, turns: knotted ? 2 : length, knotted};
    }

    /**
     * Datos de `studiedKnot`.
     * @returns {import('../ui/control-panel.js').Measures}
     */
    measure() {
        return finish(this.gradualMeasure());
    }

    /**
     * Ídem, repartidos entre cuadros. Son del nudo como está al empezar, aunque se mueva mientras tanto: de su forma
     * solo dependen el largo y la vista, que sale de una copia.
     * @returns {Generator<undefined, import('../ui/control-panel.js').Measures>}
     */
    * gradualMeasure() {
        const knot = this.studiedKnot, length = knot.length();
        const reference = this._reference.join(), untangling = this._untangling !== null;
        const {crossings} = yield* gradualSimplestView(knot.clone());
        yield;
        const polynomial = yield* gradualAlexander(knot, crossings);
        return {
            polynomial,
            determinant: knotDeterminant(polynomial),
            colorings: threeColorings(knot, crossings).length,
            linking: linkingNumbers(crossings, knot.components.length),
            intact: polynomial.join() === reference,
            untangling,
            arcs: untangling ? null : this._arcs,
            components: knot.components.length,
            length,
        };
    }
}

/**
 * Tiene cuerdas que, según sus polinomios, están sueltas, pero que en el dibujo todavía se cruzan.
 * @param {import('../core/knots/entries.js').DrawnEntry} entry
 */
const hasLoose = ({identity: pieces}) => pieces.some(({unlinked}) => unlinked);

/** @type {ReadonlySet<number>} */
const NO_PINS = new Set();

/** @param {number[]} a — xyz @param {number[]} b */
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const identity = () => Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1);
