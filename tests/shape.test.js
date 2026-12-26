/** Las medidas de la forma y su gráfico: que sean ciertas, y que nunca pasen por debajo de su mínimo. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {AreaCount, averageCrossings, seenAreas} from '../src/core/geometry/average-crossings.js';
import {totalTurns} from '../src/core/geometry/curvature.js';
import {writhes} from '../src/core/geometry/writhe.js';
import {cross, dot} from '../src/core/geometry/vectors.js';
import {buildKnot, CATALOG, catalogEntry} from '../src/core/knots/catalog.js';
import {ENCYCLOPEDIA} from '../src/core/knots/encyclopedia.js';
import {findEntry, minimumCrossings} from '../src/core/knots/entries.js';
import {Knot} from '../src/core/knots/knot.js';
import {findCrossings} from '../src/core/topology/crossings.js';
import {ShapeHistory} from '../src/ui/shape-charts.js';

/** Ángulo entre una dirección y la siguiente al repartirlas parejas en la esfera, en radianes. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

test('los cruces promedio son los que se cuentan mirando desde muchas direcciones', () => {
    for (const id of ['trefoil', 'threeTwist', 'hopf', 'tangledCircle']) {
        const knot = buildKnot(catalogEntry(id)), views = 1500;
        let seen = 0;
        for (let k = 0; k < views; k++) {
            const z = 1 - (2 * k + 1) / views, r = Math.sqrt(1 - z * z), angle = k * GOLDEN_ANGLE;
            seen += findCrossings(knot, [r * Math.cos(angle), r * Math.sin(angle), z]).length;
        }
        assert.ok(Math.abs(averageCrossings(knot) / (seen / views) - 1) < 0.01, id);
    }
});

test('las áreas de los pares de lados son las del ángulo sólido, calculado triángulo por triángulo', () => {
    const minus = (a, b) => a.map((v, c) => v - b[c]);
    const triangle = (a, b, c) => {
        const [la, lb, lc] = [a, b, c].map((v) => Math.hypot(...v));
        return 2 * Math.atan2(dot(a, cross(b, c)), la * lb * lc + dot(a, b) * lc + dot(a, c) * lb + dot(b, c) * la);
    };
    for (const id of ['threeTwist', 'borromean', 'tangledCircle']) {
        const knot = buildKnot(catalogEntry(id)), {next, vertexCount: n} = knot;
        const at = (i) => [...knot.positions.subarray(3 * i, 3 * i + 3)];
        let total = 0, signed = 0;
        for (let i = 0; i < n; i++) {
            for (let j = i + 1; j < n; j++) {
                if (next[i] === j || next[j] === i) continue;
                const [a, b, c, d] = [i, next[i], j, next[j]].map(at);
                const [ac, ad, bc, bd] = [minus(c, a), minus(d, a), minus(c, b), minus(d, b)];
                const area = triangle(ac, bd, ad) + triangle(ac, bc, bd);
                total += Math.abs(area);
                signed += area;
            }
        }
        const areas = seenAreas(knot, 0, n);
        assert.ok(Math.abs(areas.total - total) < 1e-9 && Math.abs(areas.signed - signed) < 1e-9, id);
    }
});

test('repartida entre cuadros da lo mismo, aunque la cuerda se mueva mientras tanto', () => {
    for (const id of ['threeTwist', 'borromean']) {
        const knot = buildKnot(catalogEntry(id)), crossings = averageCrossings(knot), coils = writhes(knot);
        const count = new AreaCount(knot);
        let frames = 1, clock = 0;
        // El reloj avanza en cada consulta: entran 10 lados por cuadro
        while (!count.advance(clock + 10, () => ++clock)) {
            frames++;
            knot.positions[0] += 0.1;
        }
        assert.equal(frames, Math.ceil(knot.vertexCount / 10));
        assert.ok(Math.abs(count.crossings - crossings) < 1e-9, id);
        assert.ok(count.writhes.every((coil, c) => Math.abs(coil - coils[c]) < 1e-9), id);
    }
});

test('un círculo plano no tiene cruces y da una vuelta', () => {
    const circle = Knot.fromCurves([Array.from({length: 90}, (_, i) => (
        [Math.cos(2 * Math.PI * i / 90), Math.sin(2 * Math.PI * i / 90), 0]))], 60);
    assert.ok(averageCrossings(circle) < 1e-6);
    assert.ok(Math.abs(totalTurns(circle) - 1) < 1e-6);
});

test('ninguna medida pasa por debajo de su mínimo, ni al empezar ni al acomodarse', () => {
    const others = ENCYCLOPEDIA.filter((_, i) => i % 40 === 0);
    for (const {id} of [...CATALOG, ...others]) {
        const session = new KnotSession();
        session.load(id);
        const {crossings, turns, knotted} = session.shapeFloors;
        assert.equal(crossings === null, id === 'brunnianChain', id);   // no está en las tablas
        for (let round = 0; round < 3; round++) {
            const shape = session.startShape(), {areas} = shape;
            areas.advance(Infinity);
            assert.ok(areas.crossings >= crossings - 1e-9, `${id}: ${areas.crossings} < ${crossings}`);
            assert.ok(knotted ? shape.turns > turns : shape.turns >= turns - 1e-9, `${id}: ${shape.turns} < ${turns}`);
            session.advance(150, Infinity);
        }
    }
});

test('el mínimo de cruces se sabe de los conocidos, y de un dibujo solo si es seguro', () => {
    assert.deepEqual(['trefoil', 'hopf', 'borromean', 'tangledCircle'].map((id) => minimumCrossings(findEntry(id))),
        [3, 2, 6, 0]);
    const piece = {certain: true, entries: [{crossings: 3}, {crossings: 4}]};
    assert.equal(minimumCrossings({symbol: '', identity: [piece]}), 7);
    assert.equal(minimumCrossings({symbol: '', identity: [{...piece, certain: false}]}), null);
});

test('en 4D no se mide la forma', () => {
    const session = new KnotSession();
    session.load('trefoil');
    session.setFour(true);
    assert.equal(session.startShape(), null);
});

test('la historia no crece sin fin, y conserva el comienzo y el final', () => {
    const history = new ShapeHistory();
    for (let step = 0; step < 5000; step++) history.add({step, crossings: 3, turns: 2});
    history.add({step: 4999, crossings: 9, turns: 9});
    const steps = history.samples.map((sample) => sample.step);
    assert.ok(steps.length <= 400 && steps[0] === 0 && steps.at(-1) === 4999);
    assert.ok(steps.every((step, i) => i === 0 || step > steps[i - 1]));
});
