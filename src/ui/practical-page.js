/**
 * PracticalPage — La página de los nudos que se atan de verdad: se carga uno, se suelta la cola, y se ve si aguanta.
 * También muestra cómo se ata, paso a paso.
 *
 * Usa su propia simulación (core/rope), porque acá la cuerda está abierta y todo depende de la fricción.
 */

import {DEGREE} from '../core/geometry/rotation.js';
import {PracticalKnot} from '../core/rope/practical-knots.js';
import {HAND, Outcome, Trial} from '../core/rope/trial.js';
import {FULL_TENSION, Tying} from '../core/rope/tying.js';
import {Pacer} from '../core/pace.js';
import {OrbitCamera} from '../render/orbit-camera.js';
import {RopeRenderer} from '../render/rope-renderer.js';
import {arrowOf} from './keys.js';
import {findElement, OptionGroup, optionsOf, PracticalId} from './page.js';
import {STRINGS} from './strings.js';
import {readTheme, watchTheme} from './theme.js';

/** Pasos por segundo, y en grupos de a cuántos se dan. */
const STEPS_PER_SECOND = 4200, STEP_GROUP = 10;
/** En un equipo lento la cuerda va más despacio, pero la página responde. */
const FRAME_BUDGET_MS = 11;
/** Un cuadro que tardó más que esto no se recupera: al volver a la pestaña, la cuerda daría un salto. */
const MAX_FRAME_MS = 34;
/** Radianes por píxel, y zoom por unidad de rueda: como en la app. */
const ROTATE_SPEED = 0.008, WHEEL_SPEED = 0.0012;
/** Radianes por cada flecha. */
const KEY_TURN = 5 * DEGREE;
/** Lo que sostiene la traba se redondea a esto: es aproximado, y el texto se lee en voz alta cada vez que cambia. */
const SHARE_STEP = 0.1;

/** Las uniones y el tope, acostados, se ven desde arriba; lo que rodea un poste, desde el costado. */
const FROM_ABOVE = Object.freeze({yaw: 0, pitch: 78 * DEGREE, radius: 13, center: [0, 0, 0]});
const AT_POST = Object.freeze({yaw: 66 * DEGREE, pitch: 20 * DEGREE, radius: 13, center: [0, 0, 0]});
/** Los que se atan a su propia cuerda firme, del otro lado del poste. */
const BACK_TO_FIRM = Object.freeze({yaw: 0, pitch: 60 * DEGREE, radius: 17, center: [-12, 1, 0]});
/** Los que se agarran a una cuerda gruesa: entra toda, hasta las trabas. */
const ON_THICK_ROPE = Object.freeze({yaw: 50 * DEGREE, pitch: 12 * DEGREE, radius: 26, center: [0, -2, 1]});
/**
 * Desde dónde se mira cada uno, y cuánto entra: el radio alrededor de `center`.
 * @type {Readonly<Record<string, {yaw: number, pitch: number, radius: number, center: number[]}>>}
 */
export const VIEWS = Object.freeze({
    [PracticalKnot.REEF]: FROM_ABOVE, [PracticalKnot.GRANNY]: FROM_ABOVE, [PracticalKnot.THIEF]: FROM_ABOVE,
    [PracticalKnot.OVERHAND]: FROM_ABOVE,
    [PracticalKnot.SHEET]: Object.freeze({...FROM_ABOVE, radius: 14, center: [0, -2, 0]}),
    [PracticalKnot.EIGHT]: Object.freeze({...FROM_ABOVE, radius: 16}),
    [PracticalKnot.FISHERMAN]: FROM_ABOVE, [PracticalKnot.CONSTRICTOR]: AT_POST, [PracticalKnot.GRIEF]: FROM_ABOVE,
    [PracticalKnot.ZEPPELIN]: Object.freeze({yaw: 25 * DEGREE, pitch: 28 * DEGREE, radius: 13, center: [0, 0, 0]}),
    [PracticalKnot.BUTTERFLY]: Object.freeze({yaw: 20 * DEGREE, pitch: 35 * DEGREE, radius: 14, center: [0, 1, 1]}),
    [PracticalKnot.CARRICK]: Object.freeze({...FROM_ABOVE, radius: 17}), [PracticalKnot.COW]: AT_POST,
    [PracticalKnot.HALF_HITCHES]: BACK_TO_FIRM, [PracticalKnot.TAUT_LINE]: BACK_TO_FIRM,
    [PracticalKnot.CLOVE]: AT_POST, [PracticalKnot.TURNS]: AT_POST,
    [PracticalKnot.NOOSE]: Object.freeze({yaw: 0, pitch: 60 * DEGREE, radius: 21, center: [-14, 2, 0]}),
    [PracticalKnot.BOWLINE]: Object.freeze({yaw: 0, pitch: 60 * DEGREE, radius: 25, center: [-20, 0, 0]}),
    [PracticalKnot.EIGHT_LOOP]: Object.freeze({yaw: 0, pitch: 42 * DEGREE, radius: 23, center: [-24, 4, 0]}),
    [PracticalKnot.PRUSIK]: ON_THICK_ROPE, [PracticalKnot.KLEMHEIST]: ON_THICK_ROPE,
});

/**
 * El nudo cerrado que queda al unir las puntas: su id en la app. En los demás no hay uno solo: depende de por dónde se
 * las una.
 */
export const CLOSED = Object.freeze({
    [PracticalKnot.REEF]: 'sum-3-1-3-1e', [PracticalKnot.GRANNY]: 'sum-3-1-3-1', [PracticalKnot.OVERHAND]: 'trefoil',
    [PracticalKnot.EIGHT]: 'figureEight',
});

/** Qué parte de la carga sostiene la traba de abajo, redondeada. @param {Trial} trial */
const shareOf = ({barShare}) => Math.round(barShare / SHARE_STEP) * SHARE_STEP;

/** Mientras se los ata, los que entonces ocupan más lugar que al empezar la prueba: el radio, como en VIEWS. */
const TYING_RADIUS = Object.freeze({[PracticalKnot.OVERHAND]: 24});
/** Quien pide menos movimiento en su sistema ve cada paso ya terminado. */
const LESS_MOTION = '(prefers-reduced-motion: reduce)';

export class PracticalPage {
    /** @param {Document} document — practical-knots.html */
    constructor(document) {
        this._document = document;
        this._window = document.defaultView;
        const find = (id) => findElement(document, id);
        this._canvas = find(PracticalId.CANVAS);
        this._outcome = find(PracticalId.OUTCOME);
        this._detail = find(PracticalId.DETAIL);
        this._tail = find(PracticalId.TAIL);
        this._friction = find(PracticalId.FRICTION);
        this._load = find(PracticalId.LOAD);
        this._options = optionsOf(document, OptionGroup.PRACTICAL_KNOT);
        this._camera = new OrbitCamera();
        this._pointers = new Map();
        /** Mientras se lo ata, en lugar de la prueba. @type {Tying|null} */
        this._tying = null;
        this._steps = {
            title: find(PracticalId.STEP), text: find(PracticalId.STEP_TEXT), next: find(PracticalId.STEP_NEXT),
            previous: find(PracticalId.STEP_PREVIOUS),
        };
        this._lastFrame = 0;
        /** Los grupos de pasos que tocan en cada cuadro. */
        this._pacer = new Pacer();
    }

    start() {
        this._renderer = new RopeRenderer(this._canvas);
        this._paint();
        watchTheme(this._document, () => this._paint());
        for (const option of this._options) {
            option.addEventListener('change', () => {
                const wasTying = Boolean(this._tying);
                this._begin();
                if (wasTying) this._tie();
            });
        }
        findElement(this._document, PracticalId.RESTART).addEventListener('click', () => this._begin());
        this._tail.addEventListener('click', () => {
            this.trial.held = !this.trial.held;
            this._showState();
        });
        this._friction.addEventListener('input', () => {
            this.trial.friction = this._friction.valueAsNumber;
        });
        this._load.addEventListener('input', () => {
            this.trial.load = this._load.valueAsNumber;
        });
        this._connectTying();
        this._connectCamera();
        this._begin();
        this._window.requestAnimationFrame((time) => this._onFrame(time));
    }

    /** Ata de nuevo el nudo elegido, flojo. La vista solo cambia con el nudo. */
    _begin() {
        const knot = this._options.find(({checked}) => checked).value, changed = knot !== this.trial?.knot;
        this.trial = new Trial(knot, {friction: this._friction.valueAsNumber, load: this._load.valueAsNumber});
        const {yaw, pitch, radius, center} = VIEWS[knot];
        this._tying = null;
        this._showPanel();
        this._renderer.setRope(this.trial.rope, this.trial.post, center);
        if (changed) {
            this._camera.recenter();
            this._camera.yaw = yaw;
            this._camera.pitch = pitch;
            this._describe(knot);
        }
        this._radius = radius;
        this._shown = null;
        this._showState();
    }

    /** Los botones para atarlo. */
    _connectTying() {
        const find = (id) => findElement(this._document, id), {next, previous} = this._steps;
        find(PracticalId.TIE).addEventListener('click', () => {
            this._tie();
            // El botón que se tocó ya no está: con el teclado, se sigue desde el que lo reemplaza
            next.focus({preventScroll: true});
        });
        next.addEventListener('click', () => (this._tying.isLast ? this._tryIt() : this._goToStep(1)));
        previous.addEventListener('click', () => this._goToStep(-1));
        find(PracticalId.STEP_SKIP).addEventListener('click', () => this._tryIt());
    }

    /** Empieza a atar el nudo elegido, desde la cuerda suelta. */
    _tie() {
        const {knot, post} = this.trial;
        this._tying = new Tying(knot);
        this._renderer.setRope(this._tying.rope, post, VIEWS[knot].center);
        this._radius = TYING_RADIUS[knot] ?? this._radius;
        this._showPanel();
    }

    /** Deja de atarlo, y lo prueba. */
    _tryIt() {
        this._begin();
        this._tail.focus({preventScroll: true});
    }

    /** @param {number} change — cuántos pasos, hacia atrás si es negativo */
    _goToStep(change) {
        const tying = this._tying;
        tying.goTo(tying.step + change);
        if (this._window.matchMedia(LESS_MOTION).matches) tying.finishStep();
        this._showPanel();
    }

    /** Los controles de la prueba, o los del paso que se está atando. */
    _showPanel() {
        const tying = this._tying, {title, text, next, previous} = this._steps, texts = STRINGS.practical;
        findElement(this._document, PracticalId.TRIAL).hidden = Boolean(tying);
        findElement(this._document, PracticalId.TYING).hidden = !tying;
        if (!tying) return;
        title.textContent = texts.tying.step(tying.step + 1, tying.stepCount);
        text.textContent = texts.knots[tying.knot].steps[tying.step];
        next.textContent = tying.isLast ? texts.tying.load : texts.tying.next;
        previous.disabled = tying.step === 0;
    }

    /** @param {string} knot — PracticalKnot */
    _describe(knot) {
        const find = (id) => findElement(this._document, id), {name, note} = STRINGS.practical.knots[knot];
        find(PracticalId.NAME).textContent = name;
        find(PracticalId.NOTE).textContent = note;
        this._canvas.ariaLabel = name;
        find(PracticalId.STRIPE).hidden = !this.trial.rope.twists;
        const closed = CLOSED[knot], link = find(PracticalId.CLOSED_LINK);
        find(PracticalId.CLOSED).hidden = !closed;
        if (!closed) return;
        link.hash = closed;
        link.textContent = STRINGS.knots[closed].name;
    }

    /** @param {number} time — milisegundos */
    _onFrame(time) {
        this._window.requestAnimationFrame((next) => this._onFrame(next));
        const elapsed = Math.min(MAX_FRAME_MS, time - this._lastFrame);
        this._lastFrame = time;
        // En la ventana de la app, la página queda cargada aunque no se vea
        if (this._canvas.clientWidth === 0) return;
        if (this._tying) {
            this._tying.advance(elapsed / 1000);
            this.draw();
            return;
        }
        const start = performance.now();
        for (let left = this._pacer.due(elapsed * STEPS_PER_SECOND / 1000 / STEP_GROUP); left > 0; left--) {
            this.trial.advance(STEP_GROUP);
            if (performance.now() - start > FRAME_BUDGET_MS) break;
        }
        this.draw();
    }

    /** Muestra la prueba, o el nudo a medio atar, como está ahora. */
    draw() {
        if (!this._tying) this._showState();
        const fullTension = this._tying ? FULL_TENSION : Math.max(HAND, this.trial.load);
        this._renderer.render(this._fitted(), {...this._theme, fullTension});
    }

    /** La cámara, a la distancia en que entra el nudo; salvo que se haya acercado a mano. */
    _fitted() {
        this._camera.aspect = this._canvas.clientWidth / Math.max(1, this._canvas.clientHeight);
        this._camera.follow(this._radius, true);
        return this._camera;
    }

    _paint() {
        this._theme = readTheme(this._document);
    }

    /** Escribe solo si algo cambió: el estado se lee en voz alta. */
    _showState() {
        const {trial} = this, {outcome, load, held, isStopper, isGrip} = trial, texts = STRINGS.practical;
        const shown = [outcome, load, held, outcome === Outcome.STOPPED ? shareOf(trial) : 0].join();
        if (shown === this._shown) return;
        this._shown = shown;
        this._outcome.textContent = texts.outcomes[outcome];
        this._outcome.dataset.outcome = outcome;
        this._detail.textContent = this._detailOf(this.trial);
        const labels = isStopper ? texts.stopper : isGrip ? texts.grip
            : trial.rope.marks.length > 1 ? texts.tails : texts.tail;
        this._tail.textContent = labels[held ? 'release' : 'hold'];
        this._tail.disabled = outcome === Outcome.LOOSE;
    }

    /** Qué hacer ahora, o qué significa lo que se ve. @param {Trial} trial */
    _detailOf(trial) {
        const {details, grip, tensioner, pulling} = STRINGS.practical;
        const {knot, outcome, load, hand, held, isStopper, isGrip} = trial;
        if (outcome === Outcome.STOPPED) return grip.stopped(shareOf(trial));
        if (isGrip) {
            const texts = knot === PracticalKnot.TAUT_LINE ? tensioner : grip.details;
            return texts[outcome === Outcome.REST && !held ? 'pushed' : outcome] ?? details[outcome];
        }
        if (outcome !== Outcome.HELD) return details[outcome];
        return isStopper ? details.tight : pulling(load / hand);
    }

    /** Arrastrar gira, la rueda o dos dedos acercan, y las flechas también giran. */
    _connectCamera() {
        const canvas = this._canvas, camera = this._camera, pointers = this._pointers;
        const spread = () => {
            const [a, b] = [...pointers.values()];
            return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
        };
        canvas.addEventListener('pointerdown', (e) => {
            canvas.setPointerCapture(e.pointerId);
            pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
        });
        canvas.addEventListener('pointermove', (e) => {
            const last = pointers.get(e.pointerId);
            if (!last) return;
            const before = pointers.size > 1 ? spread() : 0;
            pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
            if (before) camera.zoom(before / spread());
            else camera.rotate(-(e.clientX - last.x) * ROTATE_SPEED, (e.clientY - last.y) * ROTATE_SPEED);
        });
        for (const type of ['pointerup', 'pointercancel']) {
            canvas.addEventListener(type, (e) => pointers.delete(e.pointerId));
        }
        canvas.addEventListener('wheel', (e) => {
            // Sin Ctrl desplaza la página, que sigue debajo del dibujo; pellizcar en un panel táctil llega con Ctrl
            if (!e.ctrlKey) return;
            e.preventDefault();
            camera.zoom(Math.exp(e.deltaY * WHEEL_SPEED));
        }, {passive: false});
        canvas.addEventListener('keydown', (e) => {
            const arrow = arrowOf(e.key);
            if (!arrow) return;
            e.preventDefault();
            camera.rotate(arrow[0] * KEY_TURN, arrow[1] * KEY_TURN);
        });
    }
}
