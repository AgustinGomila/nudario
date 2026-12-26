/** La relajación en otro hilo: va a su velocidad, da el mismo nudo que en la página, y se la puede dejar cuando sea. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Diagnostics} from '../src/app/diagnostics.js';
import {KnotSession} from '../src/app/knot-session.js';
import {RemoteRelaxation} from '../src/app/remote-relaxation.js';
import {SteadyRelaxation} from '../src/app/steady-relaxation.js';
import {compare} from '../tools/diagnose.mjs';

const FRAME_MS = 1000 / 60, STEPS = 6;
const apartOf = (a, b) => a.reduce((most, v, k) => Math.max(most, Math.abs(v - b[k])), 0);

/** Un nudo ya empezado. */
function begun(id, rope = {}) {
    const session = new KnotSession();
    session.load(id);
    session.adjustRope({diameter: 0.72, ...rope});
    session.advance(20, Infinity);
    return session;
}

/** Un hilo de mentira, con el mismo reloj que la página: anda solo cuando se lo hace andar. */
class FakeThread {
    constructor(clock) {
        this._clock = clock;
        this.log = [];
        this._id = 0;
        this._isAwaited = false;
        this._relaxation = null;
    }

    postMessage(sent) {
        const {id, start, hand} = structuredClone(sent);
        this.log.push(start === undefined ? hand ? 'touch' : 'more' : start ? 'start' : 'stop');
        if (hand && id === this._id) this._relaxation.touch(hand);
        if (start !== undefined) {
            this._id = id;
            this._relaxation = start && new SteadyRelaxation(start, () => this._clock.time);
        }
        this._isAwaited = true;
    }

    run() {
        if (!this._relaxation) return;
        this._relaxation.advance();
        if (!this._isAwaited) return;
        this._isAwaited = false;
        const {busy} = this._relaxation;
        this.onmessage({data: structuredClone({id: this._id, progress: this._relaxation.progress(), busy})});
    }
}

/** La página y el otro hilo, cuadro por cuadro. */
function setUp(id, rope) {
    const clock = {time: 0}, session = begun(id, rope), thread = new FakeThread(clock);
    const remote = new RemoteRelaxation(() => thread), diagnostics = new Diagnostics(session);
    remote.load();
    thread.onmessage({data: {isReady: true}});
    diagnostics.update(0);
    const frames = (count, each = () => {
    }) => {
        for (let k = 0; k < count; k++) {
            each(k);
            for (let turn = 0; turn < 4; turn++) {
                clock.time += FRAME_MS / 4;
                thread.run();
            }
            if (!session.active) remote.stop();
            else if (!remote.advance(session, STEPS, 1)) session.advance(STEPS, Infinity);
            diagnostics.update(clock.time);
        }
    };
    return {session, remote, thread, diagnostics, frames};
}

test('da los pasos que tocan por segundo, y la cuerda queda igual que en la página', () => {
    const clock = {time: 0}, session = begun('figureEight');
    const start = structuredClone({
        state: session.save(),
        rope: session.setup.rope,
        running: true,
        stepsPerFrame: STEPS
    });
    const steady = new SteadyRelaxation(start, () => clock.time);
    for (let k = 0; k < 250; k++) {
        clock.time += 4;
        assert.equal(steady.advance(), false, 'está al día');
    }
    assert.ok(Math.abs(steady.steps - 20 - 18 - 360) <= 1, `${steady.steps}, con la ventaja`);
    session.advance(steady.steps - session.steps, Infinity);
    assert.ok(apartOf(session.knot.positions, steady.progress().positions) < 1e-9);
});

test('si no llega, da los que puede de a turnos cortos, y no junta los atrasados', () => {
    const clock = {time: 0}, session = begun('trefoil');
    const start = {state: session.save(), rope: session.setup.rope, running: true, stepsPerFrame: STEPS};
    const steady = new SteadyRelaxation(start, () => clock.time += 4);
    let turns = 0;
    for (; clock.time < 2000; turns++) {
        const before = clock.time;
        steady.advance();
        assert.ok(clock.time - before < 25, 'deja lugar para los mensajes');
    }
    assert.ok(turns > 50 && steady.steps > 150 && steady.steps < 720, `${steady.steps} pasos en ${turns} turnos`);
    clock.time += 10_000;
    steady.advance();
    assert.ok(steady._left <= 18, 'después de una pausa no los recupera');
});

test('pasa al otro hilo sin que se note', () => {
    const {session, remote, frames} = setUp('figureEight', {waveAmplitude: 1.5}), given = [];
    let last = session.steps;
    frames(120, () => {
        given.push(session.steps - last);
        last = session.steps;
    });
    assert.ok(remote.isAdopted);
    assert.ok(given.slice(1).filter((steps) => steps < 5).length <= 1 && Math.max(...given) <= 26, `${given}`);
    const alone = begun('figureEight', {waveAmplitude: 1.5});
    alone.advance(session.steps - alone.steps, Infinity);
    assert.ok(apartOf(alone.knot.positions, session.knot.positions) < 1e-6, 'el mismo camino');
});

test('ante cualquier cambio sigue la página, desde donde se veía, y al rato vuelve', () => {
    const changes = {
        rope: ({session}) => session.adjustRope({diameter: 1}),
        repulsion: ({session}) => void (session.repulsion = 'far'),
        turn: ({session}) => session.rotate([0, 1, 0], 0.2),
        bounds: ({session}) => void (session.bounds = 40),
        floor: ({session}) => void (session.floor = -30),
        load: ({session}) => session.load('trefoil'),
    };
    for (const [name, change] of Object.entries(changes)) {
        const all = setUp('figureEight'), {session, remote, thread, frames} = all;
        frames(60);
        assert.ok(remote.isAdopted, name);
        change(all);
        const {steps} = session;
        frames(1);
        assert.ok(!remote.isAdopted && thread.log.at(-1) === 'stop', `${name}: la deja`);
        assert.equal(session.steps, steps + STEPS, `${name}: sigue la página, sin perder el paso`);
        frames(60);
        assert.ok(remote.isAdopted, `${name}: vuelve`);
    }
});

/** Mueve la mano en cada cuadro, desde donde está el vértice. */
const dragging = (session, vertex) => {
    const from = [...session.knot.positions.slice(3 * vertex, 3 * vertex + 3)];
    return (k) => session.grab(vertex, from.map((v, c) => v + k * [0.4, 0.2, -0.2][c]));
};

/** El informe, repetido, da lo mismo cuadro por cuadro. */
function assertRepeats(diagnostics) {
    const {fields, segments} = JSON.parse(JSON.stringify(diagnostics.report({})));
    const {same, recorded, repeated} = compare(fields, segments.filter(({rows}) => rows.length));
    assert.ok(same, `${recorded} anotado, ${repeated} repetido`);
}

test('la mano no lo trae a la página, y el informe repite todo igual', () => {
    const {session, remote, thread, diagnostics, frames} = setUp('sum-3-1-7-6e', {waveAmplitude: 1.5});
    frames(80);
    assert.ok(remote.isAdopted);
    const before = session.knot.positions.slice(0, 3), {length} = thread.log;
    frames(50, dragging(session, 0));
    assert.ok(apartOf(before, session.knot.positions.slice(0, 3)) > 3, 'la cuerda sigue a la mano');
    assert.deepEqual(session.pull.vertex, 0);
    session.release();
    assert.equal(session.grabbedVertex, null);
    frames(150);
    assert.equal(session.pull, null);
    assert.ok(thread.log.slice(length).every((sent) => sent === 'more' || sent === 'touch'));
    assertRepeats(diagnostics);
});

test('con el nudo acomodado, tirar lo pasa enseguida, también en pausa', () => {
    for (const relaxing of [true, false]) {
        const {session, remote, diagnostics, frames} = setUp('trefoil');
        frames(relaxing ? 3000 : 60);
        session.relaxing = relaxing;
        if (!relaxing) frames(1);
        const drag = dragging(session, 10);
        frames(relaxing ? 3000 : 20, relaxing ? undefined : drag);
        frames(30, drag);
        assert.ok(remote.isAdopted, `${relaxing}`);
        session.release();
        frames(400);
        assert.ok(Math.hypot(...session.knot.middle) < 0.01, 'vuelve al centro');
        if (!relaxing) assert.equal(session.active, false);
        assertRepeats(diagnostics);
    }
});

test('los puntos fijos quedan donde se los suelta, y no se mueven', () => {
    const {session, remote, diagnostics, frames} = setUp('figureEight', {waveAmplitude: 1.5});
    session.pinning = true;
    frames(60);
    for (const vertex of [5, 60]) {
        frames(30, dragging(session, vertex));
        session.drop();
        assert.ok(session.pins.has(vertex), 'enseguida');
        frames(3);
        const at = session.knot.positions.slice(3 * vertex, 3 * vertex + 3);
        frames(60);
        assert.deepEqual(session.knot.positions.slice(3 * vertex, 3 * vertex + 3), at);
        assert.ok(remote.isAdopted);
    }
    assertRepeats(diagnostics);
    session.pinning = false;
    frames(5);
    assert.deepEqual([session.pins.size, session.setup.pins.length], [0, 0]);
});

test('lo que se hizo justo antes de volver a la página no se pierde', () => {
    const {session, remote, diagnostics, frames} = setUp('figureEight', {waveAmplitude: 1.5});
    frames(60);
    frames(10, dragging(session, 5));
    session.release();
    session.adjustRope({diameter: 1});
    frames(1);
    assert.ok(!remote.isAdopted);
    assert.deepEqual([session.pull, session.grabbedVertex], [null, null]);
    assert.ok(session.gliding, 'vuelve al centro de a poco');
    frames(40);
    assert.ok(remote.isAdopted);
    assertRepeats(diagnostics);
});

test('al acomodarse no pide más', () => {
    const {session, thread, frames} = setUp('trefoil');
    frames(3000);
    assert.equal(session.active, false);
    assert.equal(thread.log.at(-1), 'stop');
    const {length} = thread.log, {steps} = session;
    frames(100);
    assert.deepEqual([thread.log.length, session.steps], [length, steps]);
});

test('sin otro hilo, todo sigue en la página', () => {
    const session = begun('trefoil'), broken = new RemoteRelaxation(() => {
        throw new Error('no se puede');
    });
    for (let k = 0; k < 30; k++) assert.equal(broken.advance(session, STEPS, 1), false);
    assert.equal(broken.isEnabled, false);
    const failing = {
        postMessage() {
        }, terminate() {
        },
    }, remote = new RemoteRelaxation(() => failing);
    for (let k = 0; k < 30; k++) assert.equal(remote.advance(session, STEPS, 1), false, 'todavía no está listo');
    failing.onmessage({data: {isReady: true}});
    let waited = 0;
    while (remote.advance(session, STEPS, 1)) waited++;
    assert.ok(waited > 60 && waited < 200 && !remote.isEnabled, 'si no contesta, deja de esperarlo');
});
