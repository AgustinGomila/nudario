import assert from 'node:assert/strict';
import {test} from 'node:test';
import {curvatures, curvatureScale, totalTurns} from '../src/core/geometry/curvature.js';
import {Relaxer} from '../src/core/dynamics/relaxer.js';
import {cross, dot} from '../src/core/geometry/vectors.js';
import {buildKnot, CATALOG, catalogEntry} from '../src/core/knots/catalog.js';
import {Knot} from '../src/core/knots/knot.js';
import {innerMarblePieces} from '../src/render/marble.js';
import {OrbitCamera} from '../src/render/orbit-camera.js';
import {
    arrowPieces,
    beadPieces,
    farthestPieces,
    PIECE_FLOATS,
    PieceShape,
    stickPieces
} from '../src/render/knot-pieces.js';
import {paintedArrows} from '../src/render/paint.js';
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

test('la curvatura de un círculo es pareja y suma una vuelta; en los nudos, más de dos', () => {
    const circle = Knot.fromCurves([Array.from({length: 200}, (_, i) => (
        [Math.cos(2 * Math.PI * i / 200), Math.sin(2 * Math.PI * i / 200), 0]))], 60);
    assert.ok(Math.abs(totalTurns(circle) - 1) < 1e-6);
    curvatures(circle).forEach((v) => assert.ok(Math.abs(v - 2 * Math.PI / 60) < 0.005));
    // Teorema de Fáry–Milnor
    assert.ok(totalTurns(buildKnot(catalogEntry('trefoil'))) > 2);
    for (const entry of CATALOG) assert.ok(curvatureScale(buildKnot(entry)).every((v) => v >= -1 && v <= 1));
});

test('hay una cuenta por vértice y una varilla por lado, y las flechas siguen el sentido de la cuerda', () => {
    for (const entry of CATALOG) {
        const knot = buildKnot(entry), at = (i) => [...Float32Array.from(knot.positions.subarray(3 * i, 3 * i + 3))];
        const beads = beadPieces(knot, 0.4, null), sticks = stickPieces(knot, 0.4, null);
        assert.equal(beads.length, knot.vertexCount * PIECE_FLOATS);
        for (let i = 0; i < knot.vertexCount; i++) {
            const o = i * PIECE_FLOATS;
            assert.deepEqual([...sticks.subarray(o, o + 3)], at(i));
            assert.deepEqual([...sticks.subarray(o + 3, o + 6)], at(knot.next[i]));
            at(i).forEach((v, c) => assert.ok(Math.abs((beads[o + c] + beads[o + 3 + c]) / 2 - v) < 1e-5));
        }
        const arrows = arrowPieces(knot, 0.4, 2), found = new Set();
        for (let o = 0; o < arrows.length; o += PIECE_FLOATS) {
            const {start, count} = knot.components[arrows[o + 8]], i = start + Math.round(arrows[o + 7] * count);
            const side = at(knot.next[i]).map((v, c) => v - at(knot.previous[i])[c]);
            assert.ok(side.reduce((sum, v, c) => sum + v * (arrows[o + 3 + c] - arrows[o + c]), 0) > 0, entry.id);
            found.add(arrows[o + 8]);
        }
        assert.equal(found.size, knot.components.length, 'todas las cuerdas tienen flechas');
    }
    for (const shape of Object.values(PieceShape)) assert.ok(shape.every(Number.isFinite));
});

test('la flecha pintada en el tubo queda apoyada, mira a la cámara y apunta en el sentido de la cuerda', () => {
    const knot = buildKnot(catalogEntry('trefoil')), mesh = new TubeMesh(knot), radius = 0.4, eye = [3, 5, 90];
    mesh.update(radius);
    const near = ([x, y, z]) => {
        let best = 0, least = Infinity;
        for (let o = 0; o < mesh._path.length; o += 3) {
            const gap = Math.hypot(x - mesh._path[o], y - mesh._path[o + 1], z - mesh._path[o + 2]);
            if (gap < least) [best, least] = [o, gap];
        }
        return {ring: best / 3, gap: least};
    };
    const paint = paintedArrows(mesh, 2, eye);
    const point = (v) => [...paint.subarray(v * VERTEX_FLOATS, v * VERTEX_FLOATS + 6)];
    assert.ok(paint.length > 0 && paint.every(Number.isFinite));
    for (let v = 0; v < paint.length / VERTEX_FLOATS; v++) {
        const at = point(v), {gap} = near(at);
        assert.ok(gap > radius && gap < radius + 0.1, `${gap}`);
        assert.ok(at.slice(3).reduce((sum, n, c) => sum + n * (eye[c] - at[c]), 0) > 0, 'del lado que se ve');
    }
    // El último triángulo termina en la punta, y el primero empieza en la cola
    const rings = mesh._path.length / 3, last = paint.length / VERTEX_FLOATS - 1;
    const [tip] = [near(point(last)).ring], before = near(point(last - 2)).ring;
    assert.ok((tip - before + rings) % rings < rings / 2);
});

test('translúcida, se dibuja entera y del tramo más lejano al más cercano', () => {
    const knot = buildKnot(catalogEntry('borromean')), mesh = new TubeMesh(knot), eye = [30, 12, 40];
    mesh.update(0.36);
    const sorted = mesh.farthestFirst(eye), size = mesh.section.faces.length * 6;
    assert.deepEqual(sorted.slice().sort(), mesh.indices.slice().sort(), 'los mismos triángulos');
    const corner = (i) => mesh.vertices.subarray(i * VERTEX_FLOATS, i * VERTEX_FLOATS + 3);
    let last = Infinity;
    for (let k = 0; k < sorted.length; k += size) {
        // El medio del anillo donde empieza el tramo
        const middle = [0, 0, 0];
        for (let f = 0; f < size; f += 6) corner(sorted[k + f]).forEach((v, c) => (middle[c] += v * 6 / size));
        const distance = Math.hypot(...middle.map((v, c) => v - eye[c]));
        assert.ok(distance <= last + 1e-4, `${distance} después de ${last}`);
        last = distance;
    }
});

test('los triángulos del tubo miran hacia afuera: translúcido, se dibujan solo los de adelante', () => {
    const mesh = new TubeMesh(buildKnot(catalogEntry('trefoil')));
    mesh.update(0.36);
    const at = (i, from) => [0, 1, 2].map((c) => mesh.vertices[i * VERTEX_FLOATS + from + c]);
    for (let k = 0; k < mesh.indices.length; k += 3) {
        const [a, b, c] = mesh.indices.subarray(k, k + 3), [p, q, r] = [a, b, c].map((i) => at(i, 0));
        const facing = cross(q.map((v, i) => v - p[i]), r.map((v, i) => v - p[i]));
        assert.ok(dot(facing, at(a, 3)) > 0);
    }
});

test('la canica va por el medio de la cuerda, sin salirse ni saltar al cerrar la vuelta', () => {
    const knot = buildKnot(catalogEntry('borromean')), mesh = new TubeMesh(knot), radius = 0.36;
    mesh.update(radius);
    assert.equal(innerMarblePieces(mesh, radius, 0).length, 3 * PIECE_FLOATS, 'una por cuerda');
    assert.ok(innerMarblePieces(mesh, radius, 0)[6] < radius, 'entra');
    knot.components.forEach(({start, count}, component) => {
        const gap = (a, b) => Math.hypot(...a.map((v, c) => v - b[c]));
        const vertex = (i) => [...knot.positions.subarray(3 * (start + i), 3 * (start + i) + 3)];
        for (const i of [0, 1, count - 1]) assert.ok(gap(mesh.center(component, i), vertex(i)) < 1e-9);
        assert.ok(gap(mesh.center(component, 2 * count), vertex(0)) < 1e-9, 'a la segunda vuelta, donde empezó');
        for (let k = 0; k < count; k += 0.25) {
            assert.ok(gap(mesh.center(component, k), mesh.center(component, k + 0.25)) < 0.5);
        }
    });
});

test('las cuentas translúcidas van de la más lejana a la más cercana, con las caras hacia afuera', () => {
    const knot = buildKnot(catalogEntry('trefoil')), eye = [20, 5, 30], beads = beadPieces(knot, 0.36, null);
    const sorted = farthestPieces(beads, eye), distances = [];
    assert.deepEqual(sorted.slice().sort(), beads.slice().sort(), 'las mismas');
    for (let o = 0; o < sorted.length; o += PIECE_FLOATS) {
        distances.push(Math.hypot(...eye.map((v, c) => (sorted[o + c] + sorted[o + 3 + c]) / 2 - v)));
    }
    assert.ok(distances.every((v, i) => i === 0 || v <= distances[i - 1] + 1e-4));
    // Cada vértice: dirección, radio, z y la normal en esos dos
    const shape = PieceShape.BEAD, size = 6;
    for (let o = 0; o < shape.length; o += 3 * size) {
        const [p, q, r] = [0, 1, 2].map((k) => {
            const [x, y, radius, z] = shape.subarray(o + k * size, o + (k + 1) * size);
            return [x * radius, y * radius, z - 0.5];
        });
        const facing = cross(q.map((v, c) => v - p[c]), r.map((v, c) => v - p[c]));
        assert.ok(dot(facing, p.map((v, c) => v + q[c] + r[c])) > -1e-9);
    }
});
