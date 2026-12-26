/** La prueba de rendimiento: dura lo mismo en cualquier equipo, y dice bien qué lo frena. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Benchmark, Limit, Pace, SCENES, summarize} from '../src/app/benchmark.js';
import {FramePart, FrameTimes} from '../src/app/frame-times.js';
import {KnotSession} from '../src/app/knot-session.js';
import {findEntry} from '../src/core/knots/entries.js';
import {FRAMES_PER_SECOND} from '../src/core/pace.js';
import {reportText, rounded} from '../src/ui/benchmark-dialog.js';
import {ENGLISH} from '../src/ui/strings-en.js';
import {SPANISH} from '../src/ui/strings-es.js';

const STEPS = 6, IDEAL = {stepsPerFrame: STEPS, budget: 9};
const near = (value, expected, margin = 0.01) => assert.ok(Math.abs(value - expected) <= margin, `${value}`);

/** La corre en un equipo inventado. `frameOf`: por escena, cuánto dura cada cuadro y cada parte. */
function run(frameOf) {
    const benchmark = new Benchmark(IDEAL), seen = new Set();
    let time = 5000, steps = 0, last = 0, quarters = 0;
    while (benchmark.scene) {
        const {scene} = benchmark, {ms, done = 1, ...parts} = frameOf(scene);
        seen.add(scene.id);
        if (benchmark.isProbing && benchmark.resolution === 0.5) quarters++;
        assert.ok(benchmark.progress >= last && benchmark.progress <= 1, 'avanza');
        last = benchmark.progress;
        if (scene.relaxing) steps += done * STEPS * ms * FRAMES_PER_SECOND / 1000;
        benchmark.add({
            time: time += ms, steps, active: scene.relaxing, budget: 9, remote: scene.threaded ? 2 * steps : null,
            resolution: benchmark.resolution, trials: scene.adaptive ? [{resolution: 1, interval: ms, busy: 4}] : null,
            parts: {
                simulation: 1,
                walls: 1,
                drawing: 1,
                rest: 1, ...parts,
                gpu: benchmark.isProbing ? parts.gpu ?? 1 : 0
            },
        });
    }
    assert.equal(benchmark.progress, 1);
    assert.deepEqual([quarters, benchmark.resolution], [15 * SCENES.length, 1], 'mide la placa con menos píxeles');
    assert.deepEqual([...seen], SCENES.map(({id}) => id));
    return {results: benchmark.results, seconds: (time - 5000) / 1000};
}

test('dura lo mismo en un equipo rápido y en uno lento, y mide lo que hubo', () => {
    for (const ms of [1000 / 144, 1000 / 60, 50]) {
        const {results, seconds} = run(() => ({ms}));
        assert.ok(seconds >= Benchmark.seconds && seconds < Benchmark.seconds + 18, `${seconds} s`);
        for (const {
            id,
            fps,
            interval,
            parts,
            busy,
            speed,
            limit,
            pace,
            threaded,
            stepMs,
            resolution,
            trials
        } of results) {
            near(fps, 1000 / ms);
            near(interval.median, ms);
            near(busy, 4);
            assert.equal(parts.gpu, 1);
            if (id === 'idle') assert.equal(speed, null);
            else near(speed, 1);
            assert.equal(threaded, /(Thread|Low|Sharp)$/.test(id));
            if (threaded) near(stepMs, 2);
            assert.equal(resolution, id === 'simpleLow' ? 0.65 : 1);
            assert.equal(trials !== null, id.endsWith('Sharp'));
            assert.ok(limit === Limit.NONE && pace === Pace.NONE, 'va tan rápido como la pantalla');
        }
    }
});

test('dice qué frena', () => {
    const sceneWith = (heavy) => run(({id}) => (id === 'walls' ? heavy : {ms: 1000 / 60})).results
        .find(({id}) => id === 'walls');
    const limitWith = (heavy) => sceneWith(heavy).limit;
    assert.equal(limitWith({ms: 33, simulation: 9, walls: 14}), Limit.WALLS);
    assert.equal(limitWith({ms: 33, drawing: 20}), Limit.DRAWING);
    assert.equal(limitWith({ms: 33, gpu: 30}), Limit.GPU);
    assert.equal(limitWith({ms: 33}), Limit.OTHER, 'con el equipo casi libre, es algo de afuera');
    const {limit, pace} = sceneWith({ms: 1000 / 60, simulation: 9, done: 0.5});
    assert.deepEqual([limit, pace], [Limit.NONE, Pace.SIMULATION], 'fluido, pero lento');
    assert.equal(sceneWith({ms: 100, drawing: 80, done: 0.5}).pace, Pace.FRAMES);
});

test('un cuadro largo se ve en el máximo y no en la mediana', () => {
    const parts = {simulation: 2, walls: 0, drawing: 1, rest: 0, gpu: 0};
    const times = [0, 16, 32, 48, 64, 164, 180, 196, 212, 228, 244];
    const samples = times.map((time, k) => ({
        time,
        parts,
        steps: 4 * k,
        active: true,
        budget: 9,
        remote: null,
        resolution: 1
    }));
    const {interval, frames, steps, stepMs} = summarize('x', samples, [[99, 99, 99, 3, 9, 4], [9, 9, 9, 1]], {
        ...IDEAL, refresh: 16,
    });
    assert.deepEqual([interval.median, interval.max, frames, steps, stepMs], [16, 100, 10, 40, 0.5]);
});

test('las partes de un cuadro suman todo', () => {
    let clock = 10;
    const times = new FrameTimes(() => clock);
    times.start();
    for (const [part, ms] of [['rest', 1], ['simulation', 5], ['rest', 2], ['drawing', 3]]) {
        clock += ms;
        times.mark(part);
    }
    assert.deepEqual(times.parts, {simulation: 5, walls: 0, drawing: 3, gpu: 0, rest: 3});
    times.start();
    assert.ok(Object.values(times.parts).every((ms) => ms === 0));
});

test('cada escena existe, y cada escena y cada freno tiene su texto', () => {
    for (const {knot} of SCENES) assert.ok(findEntry(knot), knot);
    for (const {benchmark: {scenes, limits, paces}} of [SPANISH, ENGLISH]) {
        assert.deepEqual(Object.keys(scenes), SCENES.map(({id}) => id));
        assert.deepEqual(Object.keys(paces), Object.values(Pace));
        for (const limit of [...Object.values(Limit), ...Object.values(FramePart)]) assert.ok(limits[limit], limit);
    }
});

test('el informe entra en un mensaje y lleva todos los datos', () => {
    const device = {
        model: 'SM-A035M', platform: 'Android 13', userAgent: 'x'.repeat(150), cores: 8, memory: 4, gpu: 'Mali-G52',
        samples: 4, screen: [360, 800], pixelRatio: 2, canvas: [720, 900], touch: true, clockMs: 0.1,
    };
    const {results: scenes} = run(() => ({ms: 100 / 3, walls: 1 / 3}));
    const report = rounded({
        format: 'nudario-benchmark',
        version: 1,
        about: 'x',
        date: '',
        device,
        refresh: 30,
        scenes
    });
    const text = reportText(report);
    assert.ok(text.length < 7000, `${text.length} letras`);
    assert.ok(text.includes('SM-A035M · Android 13') && text.includes('Pantalla: 30 cuadros por segundo'));
    assert.deepEqual(JSON.parse(text.split('\n').at(-1)), report);
});

test('la sesión apartada vuelve tal cual, y sigue igual que si no la hubieran tocado', () => {
    const [session, untouched] = [0, 1].map(() => {
        const one = new KnotSession();
        one.load('figureEight');
        one.adjustRope({diameter: 0.72});
        one.advance(200, Infinity);
        one.pinning = true;
        one.grab(3, one.knot.positions.slice(9, 12).map((v) => v + 2));
        one.advance(60, Infinity);
        one.drop();
        one.rotate([0, 1, 0], 0.4);
        return one;
    });
    const bringBack = session.setAside(), {knot, steps} = session;
    session.load('torus-7-10');
    session.adjustRope({diameter: 1.8});
    session.relaxing = false;
    session.rotate([1, 0, 0], 1);
    bringBack();
    assert.ok(session.knot === knot && session.steps === steps && session.relaxing && session.diameter === 0.72);
    for (const one of [session, untouched]) one.advance(100, Infinity);
    assert.deepEqual(session.knot.positions, untouched.knot.positions);
    assert.deepEqual(session.frame, untouched.frame);
    assert.deepEqual([...session.pins], [...untouched.pins]);
});
