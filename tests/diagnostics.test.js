/** El diagnóstico: detecta lo que está mal, no avisa de más, y su informe repite la misma historia. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Diagnostics, FIELDS, Happening} from '../src/app/diagnostics.js';
import {KnotSession} from '../src/app/knot-session.js';
import {anomaliesOf, Anomaly, measureStrain} from '../src/core/dynamics/strain.js';
import {CATALOG} from '../src/core/knots/catalog.js';
import {ENGLISH} from '../src/ui/strings-en.js';
import {SPANISH} from '../src/ui/strings-es.js';
import {compare, replay} from '../tools/diagnose.mjs';

const FRAME_MS = 16, STEPS = 6;

/** Una sesión con su diagnóstico, y cómo pasar cuadros. */
function setUp(id, rope = {}) {
    const session = new KnotSession(), diagnostics = new Diagnostics(session);
    session.load(id);
    session.adjustRope({diameter: 0.72, ...rope});
    let time = 0;
    const frames = (count, each = () => {
    }) => {
        for (let k = 0; k < count; k++) {
            each(k);
            session.advance(STEPS, Infinity);
            diagnostics.update(time += FRAME_MS);
        }
    };
    return {session, diagnostics, frames};
}

/** Tira de un vértice cada vez más lejos. */
const drag = (session, vertex) => {
    const {positions: p} = session.knot, from = [p[3 * vertex], p[3 * vertex + 1], p[3 * vertex + 2]];
    return (k) => session.grab(vertex, from.map((v, c) => v + Math.min(k, 40) * [0.5, 0.3, -0.2][c]));
};
/** Como si pasara por un archivo. */
const filed = (report) => JSON.parse(JSON.stringify(report));
const typesOf = ({events}) => events.map(({type}) => type);

test('mide lados y puntas, y reconoce cada problema', () => {
    const {session} = setUp('trefoil'), {knot} = session;
    const calm = {loose: true, diameter: 3, calm: true}, held = {loose: false, diameter: 3, calm: false};
    const sample = {...measureStrain(knot), movement: 0, rest: 3.02};
    assert.ok(sample.longest < 1.1 && sample.shortest > 0.9 && sample.sharp === 0);
    assert.deepEqual(anomaliesOf(sample, calm), []);
    assert.deepEqual(anomaliesOf({...sample, movement: 0.3}, calm), [Anomaly.SHAKING]);
    assert.deepEqual(anomaliesOf({...sample, movement: 0.3, rest: 0.8}, held), []);
    assert.deepEqual(anomaliesOf({...sample, rest: 0.8}, {...calm, calm: false}), [Anomaly.SQUEEZED]);
    knot.positions[30] += 3;
    const bent = measureStrain(knot);
    assert.ok(bent.longest > 2 && [9, 10].includes(bent.longestAt) && bent.sharp > 0);
    assert.deepEqual(anomaliesOf({...sample, ...bent}, calm), [Anomaly.STRETCHED]);
    knot.positions[30] = NaN;
    assert.deepEqual(anomaliesOf({...sample, ...measureStrain(knot)}, calm), [Anomaly.INVALID]);
});

test('el informe repite lo mismo: pulsos, tirones, puntos fijos y opciones que cambian', () => {
    for (const rope of [{waveAmplitude: 1.5}, {diameter: 1.8, waveAmplitude: 1.5}]) {
        const {session, diagnostics, frames} = setUp('sum-3-1-7-6e', rope);
        frames(100);
        frames(90, drag(session, 0));
        session.pinning = true;
        session.drop();
        frames(20);
        session.adjustRope({inertia: 0.8});
        frames(60, drag(session, 90));
        session.release();
        frames(60);
        const {segments, fields} = filed(diagnostics.report({}));
        assert.ok(segments.length > 2 && segments.some(({changes}) => changes.length > 0));
        assert.ok(compare(fields, segments).same, 'cuadro por cuadro');
        const {knot} = replay(fields, segments, () => {
        }), {positions: expected} = session.knot;
        const apart = knot.positions.reduce((most, v, a) => Math.max(most, Math.abs(v - expected[a])), 0);
        assert.ok(apart < 1e-9, `termina a ${apart}`);
        assert.deepEqual(typesOf(diagnostics).filter((type) => type !== Happening.SETUP), [
            Happening.KNOT, Happening.GRAB, Happening.RELEASE, Happening.GRAB, Happening.RELEASE,
        ]);
    }
});

test('un problema guarda los cuadros de antes y de después, y no se cuenta en cada cuadro', () => {
    const {session, diagnostics, frames} = setUp('trefoil');
    frames(100);
    session.knot.positions[30] += 40;
    frames(1);
    assert.deepEqual(diagnostics.anomalies, [Anomaly.STRETCHED]);
    frames(700);
    assert.equal(typesOf(diagnostics).filter((type) => type === Anomaly.STRETCHED).length, 1);
    const {captures, segments} = filed(diagnostics.report({view: {}})), [{event, segments: ids}] = captures;
    const steps = segments.filter(({id}) => ids.includes(id)).flatMap(({rows}) => rows.map(([, step]) => step));
    assert.ok(steps[0] < event.step - 60 * STEPS && steps.at(-1) > event.step, 'antes y después');
    diagnostics.reportBroken();
    assert.equal(typesOf(diagnostics).at(-1), Anomaly.BROKEN);
});

test('con otro nudo empieza de nuevo, y en 4D no anota', () => {
    const {session, diagnostics, frames} = setUp('trefoil');
    frames(50);
    session.setFour(true);
    frames(5);
    assert.equal(diagnostics.sample, null);
    session.setFour(false);
    session.load('hopf');
    frames(50);
    const {segments, knot} = diagnostics.report({});
    assert.ok(knot.id === 'hopf' && segments.every((segment) => segment.knot === 'hopf'));
});

test('ningún nudo del catálogo avisa de más, ni al acomodarse ni con un tirón', () => {
    for (const {id} of CATALOG) {
        for (const diameter of [0.72, 3]) {
            const {session, diagnostics, frames} = setUp(id, {diameter});
            frames(260);
            frames(60, drag(session, 5));
            const anomalies = typesOf(diagnostics).filter((type) => Object.values(Anomaly).includes(type));
            assert.deepEqual(anomalies, [], `${id}, ${diameter}`);
        }
    }
});

test('el resumen entra en un mensaje, y cada campo y cada cosa que pasa tiene su texto', () => {
    const {diagnostics, frames} = setUp('sum-3-1-7-6e');
    frames(700);
    const summary = JSON.stringify(diagnostics.summary({view: {}}));
    assert.ok(summary.length < 12_000 && !summary.includes('positions'), `${summary.length} letras`);
    for (const {diagnostics: texts} of [SPANISH, ENGLISH]) {
        assert.deepEqual(Object.keys(texts.fields), [...FIELDS]);
        assert.deepEqual(Object.keys(texts.events).sort(),
            [...Object.values(Happening), ...Object.values(Anomaly)].sort());
    }
});
