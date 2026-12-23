import assert from 'node:assert/strict';
import {test} from 'node:test';
import {CATALOG, buildKnot, catalogEntry} from '../src/core/knots/catalog.js';
import {Knot} from '../src/core/knots/knot.js';
import {alexanderSteps} from '../src/core/topology/alexander-steps.js';
import {viewBasis} from '../src/core/topology/crossings.js';
import {contourOf, diagramOutline} from '../src/render/diagram-outline.js';

const DIRECTIONS = [undefined, [1, 0, 0], [0, 1, 0], [0, 0, 1]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Determinante con pivoteo, en punto flotante: otra cuenta, independiente de la que se prueba. */
function determinant(m) {
    let det = 1;
    m = m.map((row) => row.slice());
    for (let c = 0; c < m.length; c++) {
        let pivot = c;
        for (let r = c; r < m.length; r++) if (Math.abs(m[r][c]) > Math.abs(m[pivot][c])) pivot = r;
        if (Math.abs(m[pivot][c]) < 1e-12) return 0;
        if (pivot !== c) {
            [m[pivot], m[c]] = [m[c], m[pivot]];
            det = -det;
        }
        det *= m[c][c];
        for (let r = c + 1; r < m.length; r++) {
            const factor = m[r][c] / m[c][c];
            for (let k = c; k < m.length; k++) m[r][k] -= factor * m[c][k];
        }
    }
    return det;
}

test('la matriz que se muestra da el determinante y el polinomio que se muestran', () => {
    for (const entry of CATALOG) {
        const knot = buildKnot(entry);
        for (const direction of DIRECTIONS) {
            const steps = alexanderSteps(knot, 1, direction), {matrix} = steps;
            assert.deepEqual(steps.polynomial, entry.alexander, entry.id);
            assert.ok(matrix.every((row) => row.length === steps.arcs.length));
            for (const t of [-1, 0.5, 1]) {
                const values = matrix.map((row) => row.map(([constant, linear]) => constant + linear * t));
                for (const row of values) {
                    assert.ok(Math.abs(row.reduce((a, b) => a + b, 0)) < 1e-12, 'cada fila suma cero');
                }
                const expected = steps.determinant.reduce((sum, c, k) => sum + c * t ** k, 0);
                const actual = determinant(values.slice(0, -1).map((row) => row.slice(0, -1)));
                assert.ok(Math.abs(actual - expected) < 1e-6 * Math.max(1, Math.abs(expected)),
                    `${entry.id}: ${actual} ${expected}`);
            }
        }
    }
});

test('derecha e izquierda son las que se ven desde la hebra de arriba', () => {
    for (const entry of CATALOG) {
        const knot = buildKnot(entry), p = knot.positions;
        // Corte mínimo: la punta de cada arco queda pegada al cruce
        const {crossings, arcs, relations, direction} = alexanderSteps(knot, 0.02, [0, 0, 1]);
        const {right, up} = viewBasis(direction), outline = diagramOutline(knot, {direction, crossings, arcs});
        crossings.forEach(({over}, k) => {
            const a = Math.floor(over), b = knot.next[a];
            const along = [0, 1, 2].map((c) => p[3 * b + c] - p[3 * a + c]);
            const start = [0, 1, 2].map((c) => p[3 * a + c]);
            const dx = dot(along, right), dy = dot(along, up), sx = dot(start, right), sy = dot(start, up);
            // > 0: a la izquierda de la hebra de arriba
            const side = ([x, y]) => dx * (y - sy) - dy * (x - sx);
            const [atX, atY] = outline.crossings[k].at;
            const nearest = (arc) => [outline.arcs[arc][0], outline.arcs[arc].at(-1)]
                .reduce((m, q) => (Math.hypot(q[0] - atX, q[1] - atY) < Math.hypot(m[0] - atX, m[1] - atY) ? q : m));
            if (relations[k].left === relations[k].right) return;
            assert.ok(side(nearest(relations[k].left)) > 0, `${entry.id}, cruce ${k}: izquierda`);
            assert.ok(side(nearest(relations[k].right)) < 0, `${entry.id}, cruce ${k}: derecha`);
        });
    }
});

test('sin cruces y con anillos sueltos también hay pasos', () => {
    const ring = (x) => Array.from({length: 40}, (_, i) =>
        [x + Math.cos(i * Math.PI / 20), Math.sin(i * Math.PI / 20), 0]);
    const circle = alexanderSteps(Knot.fromCurves([ring(0)], 40), 1);
    assert.deepEqual([circle.matrix, circle.determinant, circle.polynomial], [[], [1], [1]]);
    assert.deepEqual(alexanderSteps(Knot.fromCurves([ring(0), ring(5)], 80), 1).polynomial, []);
});

test('el contorno del diagrama sigue cada arco de punta a punta', () => {
    const knot = buildKnot(catalogEntry('whitehead')), steps = alexanderSteps(knot, 1);
    const outline = diagramOutline(knot, steps);
    assert.equal(outline.arcs.length, steps.arcs.length);
    for (const line of outline.arcs) {
        for (let k = 1; k < line.length; k++) {
            assert.ok(Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]) < 0.6);
        }
    }
});

test('el contorno de un arco lo rodea a la misma distancia', () => {
    const line = Array.from({length: 40}, (_, k) => [10 * Math.cos(k / 20), 10 * Math.sin(k / 20)]);
    const contour = contourOf(line, 1);
    for (const [x, y] of contour) {
        const nearest = Math.min(...line.map((point) => Math.hypot(point[0] - x, point[1] - y)));
        assert.ok(Math.abs(nearest - 1) < 0.01, `a ${nearest}`);
    }
    // Sin saltos, tampoco al cerrarse ni en las puntas
    contour.forEach((point, k) => {
        const previous = contour.at(k - 1);
        assert.ok(Math.hypot(point[0] - previous[0], point[1] - previous[1]) < 0.7, `salto en ${k}`);
    });
    const beyond = Math.max(...contour.map(([x, y]) => x * Math.sin(-39 / 20) + y * Math.cos(39 / 20)));
    assert.ok(beyond > 0.9, 'pasa por afuera de la punta');
});

test('el contorno de una horquilla no se enreda por adentro', () => {
    // Una U más angosta que el contorno
    const bend = Array.from({length: 21}, (_, k) => Math.PI * k / 20)
        .map((angle) => [0.5 * Math.cos(angle), 0.5 * Math.sin(angle)]);
    const side = Array.from({length: 20}, (_, k) => 0.2 * k - 4);
    const line = [...side.map((y) => [0.5, y]), ...bend, ...side.toReversed().map((y) => [-0.5, y])];
    for (const [x, y] of contourOf(line, 1)) {
        assert.ok(line.every((point) => Math.hypot(point[0] - x, point[1] - y) > 0.97), `muy cerca: ${x}, ${y}`);
    }
});
