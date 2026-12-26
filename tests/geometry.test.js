import assert from 'node:assert/strict';
import {test} from 'node:test';
import {closedLength, resampleClosed, sampleClosed, smoothCurve, smoothPoint} from '../src/core/geometry/curves.js';
import {segmentDistance, segmentDistance4} from '../src/core/geometry/segments.js';
import {buildKnot, catalogEntry} from '../src/core/knots/catalog.js';
import {random} from './helpers.js';

const distance = (...points) => segmentDistance(Float64Array.from(points.flat()), 0, 1, 2, 3);

test('distancia entre segmentos: casos conocidos', () => {
    assert.equal(distance([-1, 0, 0], [1, 0, 0], [0, -1, 2], [0, 1, 2]), 2, 'cruzados');
    assert.equal(distance([0, 0, 0], [1, 0, 0], [0, 3, 0], [1, 3, 0]), 3, 'paralelos');
    assert.equal(distance([0, 0, 0], [1, 0, 0], [3, 0, 0], [4, 0, 0]), 2, 'alineados');
    assert.equal(distance([0, 0, 0], [1, 0, 0], [4, 4, 0], [4, 9, 0]), 5, 'de punta a punta');
    assert.equal(distance([1, 1, 1], [1, 1, 1], [1, 1, 4], [1, 5, 4]), 3, 'un punto');
});

test('distancia entre segmentos: coincide con una búsqueda por muestreo', () => {
    const next = random(7), point = () => [next() * 4, next() * 4, next() * 4];
    const at = (a, b, t) => a.map((v, c) => v + t * (b[c] - v));
    for (let k = 0; k < 200; k++) {
        const [a, b, c, d] = [point(), point(), point(), point()];
        let sampled = Infinity;
        for (let i = 0; i <= 60; i++) {
            for (let j = 0; j <= 60; j++) {
                const p = at(a, b, i / 60), q = at(c, d, j / 60);
                sampled = Math.min(sampled, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
            }
        }
        const exact = distance(a, b, c, d);
        assert.ok(exact <= sampled + 1e-12 && sampled - exact < 0.12, `${exact} contra ${sampled}`);
    }
});

test('el remuestreo reparte los puntos a igual distancia y conserva el largo', () => {
    const ellipse = sampleClosed((t) => [3 * Math.cos(t), Math.sin(t), 0], 2000);
    const points = resampleClosed(ellipse, 100);
    const gaps = points.map((p, i) => Math.hypot(...p.map((v, c) => v - points[(i + 1) % 100][c])));
    assert.equal(points.length, 100);
    assert.ok(Math.max(...gaps) / Math.min(...gaps) < 1.02);
    assert.ok(Math.abs(closedLength(points) / closedLength(ellipse) - 1) < 0.002);
});

test('en cuatro dimensiones, la altura separa a dos segmentos que se cruzan', () => {
    const contact = new Float64Array(6);
    const at = (w) => segmentDistance4(Float64Array.of(-1, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, w, 0, 1, 0, w), 0, 1, 2, 3,
        contact);
    assert.equal(at(0), 0);
    assert.equal(at(2), 2);
    assert.deepEqual([...contact], [0.5, 0.5, 0, 0, 0, -2]);
});

test('la curva suave entera es la misma que punto por punto, con tangentes unitarias', () => {
    // Un enlace: cada cuerda se cierra sobre sí misma
    const knot = buildKnot(catalogEntry('hopf')), perSide = 3, size = 3 * perSide * knot.vertexCount;
    const points = new Float64Array(size), tangents = new Float64Array(size);
    smoothCurve(knot, perSide, points, tangents);
    const point = [0, 0, 0], tangent = [0, 0, 0];
    for (let k = 0; k < size / 3; k++) {
        smoothPoint(knot, Math.floor(k / perSide), k % perSide / perSide, point, 0, tangent);
        const length = Math.hypot(...tangent);
        for (let c = 0; c < 3; c++) {
            assert.ok(Math.abs(points[3 * k + c] - point[c]) < 1e-12, `punto ${k}`);
            assert.ok(Math.abs(tangents[3 * k + c] - tangent[c] / length) < 1e-12, `tangente ${k}`);
        }
    }
});
