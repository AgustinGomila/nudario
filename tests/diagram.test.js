import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Relaxer} from '../src/core/dynamics/relaxer.js';
import {buildKnot, CATALOG, catalogEntry} from '../src/core/knots/catalog.js';
import {wrap} from '../src/core/geometry/curves.js';
import {findCrossings, NearbySides} from '../src/core/topology/crossings.js';
import {buildDiagram} from '../src/core/topology/diagram.js';
import {diagramStrokes, STROKE_FLOATS, strokePoints} from '../src/render/diagram-strokes.js';
import {OrbitCamera} from '../src/render/orbit-camera.js';
import {ProjectionRoom} from '../src/render/projection-room.js';

const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

function relaxed(entry, steps = 800) {
    const knot = buildKnot(entry), relaxer = new Relaxer(knot);
    for (let k = 0; k < steps; k++) relaxer.step();
    return knot;
}

test('un arco por paso por abajo, y cada corte rodea solo su cruce', () => {
    for (const entry of CATALOG) {
        const knot = relaxed(entry);
        for (const axis of AXES) {
            const {crossings, arcs} = buildDiagram(knot, axis, 1.1);
            knot.components.forEach(({start, count}, c) => {
                const own = arcs.filter((a) => a.component === c);
                const under = crossings.filter((x) => x.underComponent === c).map((x) => x.under - start);
                const over = crossings.filter((x) => x.overComponent === c).map((x) => x.over - start);
                assert.equal(own.length, Math.max(1, under.length), entry.id);
                const drawn = (at) => own.some(({
                                                    from,
                                                    to
                                                }) => [at - count, at, at + count].some((v) => v >= from && v <= to));
                assert.ok(own.every(({from, to}) => to >= from), entry.id);
                assert.ok(over.every(drawn), `${entry.id}: se cortó una hebra de arriba`);
                assert.ok(!under.some(drawn), `${entry.id}: no se cortó la de abajo`);
            });
        }
    }
});

test('una pared nunca muestra menos cruces que el mínimo del nudo', () => {
    const minimum = {
        trefoil: 3, figureEight: 4, cinquefoil: 5, threeTwist: 5, stevedore: 6, sixThree: 6,
        torus34: 8, hopf: 2, whitehead: 5, borromean: 6, tangledCircle: 0,
        brunnianChain: 0,   // no está en las tablas
    };
    for (const entry of CATALOG) {
        const knot = relaxed(entry);
        for (const axis of AXES) {
            const {length} = buildDiagram(knot, axis, 1).crossings;
            assert.ok(length >= minimum[entry.id], `${entry.id}: ${length}`);
        }
    }
});

test('visto desde atrás hay los mismos cruces, con arriba y abajo cambiados', () => {
    const knot = relaxed(catalogEntry('stevedore'));
    const front = buildDiagram(knot, [0, 0, 1], 1).crossings, back = buildDiagram(knot, [0, 0, -1], 1).crossings;
    const key = (a, b) => `${a.toFixed(6)}/${b.toFixed(6)}`;
    assert.deepEqual(front.map((c) => key(c.over, c.under)).sort(), back.map((c) => key(c.under, c.over)).sort());
    assert.deepEqual(front.map((c) => c.sign).sort(), back.map((c) => c.sign).sort());
});

test('los cruces son los mismos comparando todos los lados, y conservando la lista de los cercanos', () => {
    // Un nudo y un enlace, que se mueven poco al relajarse y de golpe al girar
    for (const id of ['stevedore', 'hopf']) {
        const knot = buildKnot(catalogEntry(id)), relaxer = new Relaxer(knot), n = knot.vertexCount, all = [];
        for (let i = 0; i < n; i++) {
            for (let j = i + 1; j < n; j++) if (j !== knot.next[i] && i !== knot.next[j]) all.push(i, j);
        }
        const nearby = AXES.map((axis) => new NearbySides(axis));
        const lists = new Set();
        for (let k = 0; k < 60; k++) {
            relaxer.step();
            if (k % 20 === 19) {
                const p = knot.positions;
                for (let o = 0; o < p.length; o += 3) [p[o], p[o + 1], p[o + 2]] = [p[o + 1], p[o + 2], p[o]];
            }
            AXES.forEach((axis, a) => {
                const pairs = nearby[a].of(knot), expected = findCrossings(knot, axis, Int32Array.from(all));
                lists.add(pairs);
                assert.deepEqual(findCrossings(knot, axis), expected, `${id}, paso ${k}`);
                assert.deepEqual(findCrossings(knot, axis, pairs), expected, `${id}, paso ${k}, conservada`);
            });
        }
        assert.ok(lists.size > 3 && lists.size < 90, `se buscaron ${lists.size} veces`);
    }
});

test('los trazos siguen la proyección del nudo', () => {
    const knot = relaxed(catalogEntry('trefoil')), p = knot.positions;
    const strokes = diagramStrokes(knot, strokePoints(knot), [{component: 0, from: 0, to: knot.vertexCount}], 1);
    assert.equal(strokes.length / STROKE_FLOATS, 3 * knot.vertexCount);
    for (let i = 0; i < knot.vertexCount; i++) {
        const o = 3 * i * STROKE_FLOATS;
        assert.ok(Math.abs(strokes[o] - p[3 * i + 2]) < 1e-5 && Math.abs(strokes[o + 1] - p[3 * i]) < 1e-5);
    }
});

test('el trazo de las paredes ocupa siempre lo mismo de la habitación', () => {
    const room = new ProjectionRoom();
    const [small, large] = ['hopf', 'torus34'].map((id) => buildKnot(catalogEntry(id)));
    room.measure(small, false);
    room.fit(0, true);
    const share = room.lineRadius / room.halfSize;
    room.measure(large, false);
    room.fit(0, true);
    assert.ok(Math.abs(room.lineRadius / room.halfSize - share) < 1e-12);
});

test('las paredes quedan detrás del nudo desde cualquier ángulo', () => {
    const knot = relaxed(catalogEntry('hopf'), 0), camera = new OrbitCamera(), room = new ProjectionRoom();
    room.measure(knot, false);
    room.fit(0, true);
    camera.follow(room.viewRadius(true), true);
    for (let k = 0; k < 40; k++) {
        camera.rotate(0.7, k % 2 ? 0.9 : -1.1);
        room.update(knot, camera);
        for (const {axis, side, fade} of room.walls) {
            assert.ok(room.halfSize > knot.radius());
            if (fade > 0) assert.ok(camera.eye[axis] * side > 0);
        }
    }
});

test('el atajo para volver a la curva da justo lo mismo que el resto', () => {
    for (const count of [3, 120, 921]) {
        const places = [0, 1 / 3, count / 2, count - 1e-15, count - count * Number.EPSILON, count, 2 * count, -1e-18,
            -0.25, -count, 3.7 * count, ...Array.from({length: 500}, (_, k) => count * (Math.sin(k) + 0.5))];
        for (const at of places) assert.equal(wrap(at, count), ((at % count) + count) % count, `${at} de ${count}`);
    }
});
