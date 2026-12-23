import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Relaxer} from '../src/core/dynamics/relaxer.js';
import {buildKnot, CATALOG, catalogEntry} from '../src/core/knots/catalog.js';
import {OrbitCamera} from '../src/render/orbit-camera.js';
import {TubeMesh, VERTEX_FLOATS} from '../src/render/tube-mesh.js';

test('la malla no se retuerce: los anillos vecinos quedan alineados, también al cerrar', () => {
    for (const entry of CATALOG) {
        const knot = buildKnot(entry), mesh = new TubeMesh(knot), relaxer = new Relaxer(knot);
        // Ya suave: en las curvas cerradas de la forma inicial las normales cambian solas
        for (let k = 0; k < 500; k++) relaxer.step();
        mesh.update(0.3);
        const v = mesh.vertices;
        assert.ok(v.every(Number.isFinite), entry.id);
        // Cada triángulo une dos anillos seguidos; sin giro, sus normales casi coinciden
        for (let k = 0; k < mesh.indices.length; k += 6) {
            const a = mesh.indices[k] * VERTEX_FLOATS, b = mesh.indices[k + 2] * VERTEX_FLOATS;
            const dot = v[a + 3] * v[b + 3] + v[a + 4] * v[b + 4] + v[a + 5] * v[b + 5];
            assert.ok(dot > 0.9, `${entry.id}: ${dot}`);
        }
    }
});

test('la cámara deshace su propia proyección', () => {
    const camera = new OrbitCamera();
    camera.aspect = 1.7;
    camera.rotate(1.1, -0.6);
    const point = [3, -4, 5], {x, y, depth} = camera.project(point);
    camera.unproject(x, y, depth).forEach((v, c) => assert.ok(Math.abs(v - point[c]) < 1e-9));
    // Y coincide con la matriz que usa WebGL
    const m = camera.viewProjection, clip = (r) => m[r] * 3 + m[4 + r] * -4 + m[8 + r] * 5 + m[12 + r];
    assert.ok(Math.abs(clip(0) / clip(3) - x) < 1e-5 && Math.abs(clip(1) / clip(3) - y) < 1e-5);
});

test('el avance no vuelve atrás en ningún triángulo: si no, ahí se verían todos los colores', () => {
    for (const entry of CATALOG) {
        const knot = buildKnot(entry), mesh = new TubeMesh(knot);
        mesh.update(0.3);
        const advance = (i) => mesh.vertices[i * VERTEX_FLOATS + 6],
            corner = (i) => [0, 1, 2].map((c) => mesh.vertices[i * VERTEX_FLOATS + c]);
        for (let k = 0; k < mesh.indices.length; k += 6) {
            const [a, , b] = mesh.indices.subarray(k, k + 3);
            assert.ok(advance(b) > advance(a) && advance(b) - advance(a) < 0.02, entry.id);
        }
        // El anillo de cierre coincide con el primero: el tubo no queda abierto
        const last = mesh.vertices.length / VERTEX_FLOATS - 1, rings = 3 * knot.components.at(-1).count;
        corner(last).forEach((v, c) => assert.ok(Math.abs(v - corner(last - 16 * rings)[c]) < 1e-5, entry.id));
    }
});

test('la altura en 4D pasa a la malla, pareja entre vértices', () => {
    const knot = buildKnot(catalogEntry('trefoil')), mesh = new TubeMesh(knot);
    const height = (ring) => mesh.vertices[ring * (mesh.indices[2] - mesh.indices[0]) * VERTEX_FLOATS
        + VERTEX_FLOATS - 1];
    mesh.update(0.3);
    assert.equal(height(3), 0);
    mesh.update(0.3, Float64Array.from({length: knot.vertexCount}, (_, i) => (i === 1 ? 0.75 : 0)));
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((ring) => Number(height(ring).toFixed(3))),
        [0, 0.25, 0.5, 0.75, 0.5, 0.25, 0]);
});
