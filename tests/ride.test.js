/** La cámara que viaja por la cinta detrás de la canica. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Relaxer} from '../src/core/dynamics/relaxer.js';
import {dot} from '../src/core/geometry/vectors.js';
import {buildKnot, catalogEntry} from '../src/core/knots/catalog.js';
import {Knot} from '../src/core/knots/knot.js';
import {RibbonMesh, RibbonPlane} from '../src/render/ribbon-mesh.js';
import {RideCamera} from '../src/render/ride-camera.js';
import {RopeShape} from '../src/render/rope-shape.js';
import {beadMarblePieces, innerMarblePieces, marbleCenter, marblePieces} from '../src/render/marble.js';
import {TubeMesh, VERTEX_FLOATS} from '../src/render/tube-mesh.js';

const WIDTH = 1.8, FRAME = 1 / 60;

/**
 * Un nudo ya suave, su cinta y la cámara puesta en ella.
 * @param {string} id
 * @param {number} halfTurns
 * @param {string} [plane] — RibbonPlane
 */
function boarded(id, halfTurns, plane = RibbonPlane.FLAT) {
    const knot = buildKnot(catalogEntry(id)), relaxer = new Relaxer(knot), camera = new RideCamera();
    relaxer.diameter = WIDTH;
    for (let k = 0; k < 300; k++) relaxer.step();
    const mesh = new RibbonMesh(knot, plane);
    mesh.setHalfTurns(halfTurns);
    mesh.update(WIDTH / 2);
    camera.follow(mesh, RopeShape.RIBBON, WIDTH / 2, 0, FRAME);
    return {knot, relaxer, mesh, camera};
}

const gap = (a, b) => Math.hypot(...a.map((v, c) => v - b[c]));

test('ve la canica adelante, y los ejes son perpendiculares también al mirar a un costado', () => {
    for (const plane of Object.values(RibbonPlane)) {
        const {mesh, camera} = boarded('figureEight', 1, plane);
        const {x, y, depth} = camera.project(mesh.above(0, 0, WIDTH / 2));
        assert.ok(depth > 0 && Math.abs(x) < 0.5 && Math.abs(y) < 0.7, `${plane}: ${x}, ${y}, ${depth}`);
        camera.rotate(0.7, 0.4);
        const {right, up, back} = camera.basis;
        for (const [a, b, value] of [[right, up, 0], [up, back, 0], [right, right, 1], [up, up, 1], [back, back, 1]]) {
            assert.ok(Math.abs(dot(a, b) - value) < 1e-9);
        }
    }
});

test('girar a la derecha corre lo que se ve a la izquierda, y mirar arriba, hacia abajo', () => {
    const {mesh, camera} = boarded('trefoil', 0), point = mesh.above(0, 3, 0), before = camera.project(point);
    camera.rotate(0.1, 0);
    assert.ok(camera.project(point).x < before.x);
    camera.recenter();
    camera.rotate(0, 0.1);
    assert.ok(camera.project(point).y < before.y);
});

test('con una sola cara, después de una vuelta está del otro lado, y después de dos, donde empezó', () => {
    const {mesh, camera} = boarded('trefoil', 1), [length] = mesh.lengths, eyes = [], ups = [];
    for (const laps of [1, 2, 3]) {
        camera.restart();
        camera.follow(mesh, RopeShape.RIBBON, WIDTH / 2, laps * length, FRAME);
        eyes.push(camera.eye);
        ups.push(camera.basis.up);
    }
    assert.ok(gap(eyes[0], eyes[1]) > WIDTH && dot(ups[0], ups[1]) < -0.5, 'del otro lado');
    assert.ok(gap(eyes[0], eyes[2]) < 1e-6 && gap(ups[0], ups[2]) < 1e-6, 'donde empezó');
});

test('viaja sin sacudirse ni meterse en otra hebra, aunque el nudo se mueva', () => {
    for (const id of ['figureEight', 'borromean']) {
        const {knot, relaxer, mesh, camera} = boarded(id, 1), {start, count} = knot.components[0];
        let travelled = 0, last = camera.basis;
        for (let k = 0; k < 600; k++) {
            relaxer.step();
            mesh.update(WIDTH / 2);
            travelled += 6.4 * FRAME;
            camera.follow(mesh, RopeShape.RIBBON, WIDTH / 2, travelled, FRAME);
            const {basis, eye} = camera;
            const trace = dot(last.right, basis.right) + dot(last.up, basis.up) + dot(last.back, basis.back);
            const degreesPerSecond = Math.acos(Math.min(1, (trace - 1) / 2)) * 180 / Math.PI / FRAME;
            assert.ok(degreesPerSecond < 120, `${id}: ${degreesPerSecond}° por segundo`);
            last = basis;
            for (let i = 0; i < knot.vertexCount; i++) {
                const along = Math.abs(i - start - (travelled + count) % count);
                if (i < start + count && Math.min(along, count - along) < 10) continue;
                assert.ok(gap(eye, [...knot.positions.subarray(3 * i, 3 * i + 3)]) > WIDTH / 2, `${id}, hebra ${i}`);
            }
        }
    }
});

test('mirando 0 lados adelante, la canica no se mueve del medio, la vista no salta, y encima mira adelante', () => {
    for (const shape of Object.values(RopeShape)) {
        const {knot, relaxer, mesh: ribbon, camera} = boarded('figureEight', 1);
        const isRibbon = shape === RopeShape.RIBBON, radius = isRibbon ? WIDTH / 2 : 0.36;
        const mesh = isRibbon ? ribbon : new TubeMesh(knot);
        camera.restart();
        let last = null, travelled = 0;
        const advance = () => {
            relaxer.step();
            mesh.update(radius);
            travelled += 6.4 * FRAME;
            camera.follow(mesh, shape, radius, travelled, FRAME);
            const {back, up} = camera.basis;
            assert.ok([...back, ...up].every(Number.isFinite), shape);
            if (last) {
                const turn = Math.acos(Math.min(1, dot(back, last))) * 180 / Math.PI / FRAME;
                assert.ok(turn < 250, `${shape}: ${turn}° por segundo`);
            }
            last = back;
        };
        for (let k = 0; k < 60; k++) advance();
        camera.lookAhead = 0;
        for (let k = 0; k < 120; k++) advance();
        for (let k = 0; k < 600; k++) {
            advance();
            const {x, y, depth} = camera.project(marbleCenter(mesh, shape, radius, 0, travelled));
            assert.ok(depth > 0 && Math.hypot(x, y) < 1e-3, `${shape}, cuadro ${k}: ${x}, ${y}`);
        }
        while (camera.distance > 0) camera.zoom(0.5);
        for (let k = 0; k < 120; k++) advance();
        const {depth} = camera.project(mesh.center(0, travelled + 3));
        assert.ok(depth > 1, `${shape}: ${depth}`);
    }
});

test('la distancia y el tamaño de la canica no cambian al ensanchar la cinta', () => {
    const seen = [1.8, 2.4, 3].map((width) => {
        const mesh = new RibbonMesh(Knot.fromCurves([Array.from({length: 400}, (_, i) => (
            [Math.cos(Math.PI * i / 200), Math.sin(Math.PI * i / 200), 0]))], 400), RibbonPlane.FLAT);
        mesh.update(width / 2);
        const camera = new RideCamera(), sizes = [];
        for (const distance of [2, 4, 8]) {
            camera.distance = distance;
            camera.restart();
            camera.follow(mesh, RopeShape.RIBBON, width / 2, 20, FRAME);
            const real = gap(camera.eye, marbleCenter(mesh, RopeShape.RIBBON, width / 2, 0, 20));
            assert.ok(Math.abs(real - distance) < 0.05 * distance, `ancho ${width}, a ${distance}: ${real}`);
            sizes.push(marblePieces(mesh, width, 20)[6] / real);
        }
        return sizes;
    });
    for (const sizes of seen) sizes.forEach((v, k) => assert.ok(Math.abs(v / seen[0][k] - 1) < 0.05, `${seen}`));
});

test('con cuadros desparejos la vista no tiembla, tampoco si el nudo gira rápido', () => {
    const axis = [0.6, 0, 0.8], speed = 1.5;
    for (const lookAhead of [0, 0.5, 2, 5]) {
        const {knot, mesh, camera} = boarded('figureEight', 0), turns = [];
        Object.assign(camera, {lookAhead, distance: 8});
        let travelled = 0, last = null;
        for (let k = 0; k < 400; k++) {
            // Uno de cada tres dura el doble
            const seconds = (k % 3 ? 1 : 2) * FRAME;
            knot.rotate(axis, speed * seconds);
            mesh.update(WIDTH / 2);
            travelled += 10 * seconds;
            camera.follow(mesh, RopeShape.RIBBON, WIDTH / 2, travelled, seconds);
            const {back} = camera.basis;
            if (last && k > 60) turns.push({seconds, speed: back.map((v, c) => (v - last[c]) / seconds)});
            last = back;
        }
        // Lo que se aparta cada cuadro de ir parejo entre sus vecinos
        const shakes = turns.slice(1, -1).map((turn, k) => turn.seconds * gap(turn.speed,
            turns[k].speed.map((v, c) => (v + turns[k + 2].speed[c]) / 2))).sort((a, b) => a - b);
        const usual = shakes[Math.floor(shakes.length / 2)] * 180 / Math.PI;
        assert.ok(usual < 0.05, `mirando ${lookAhead} adelante: ${usual}°`);
    }
});

test('acercarse la deja encima de la canica, y alejarse tiene un límite', () => {
    const {mesh, camera} = boarded('trefoil', 1), behind = () => {
        camera.follow(mesh, RopeShape.RIBBON, WIDTH / 2, 40, FRAME);
        return gap(camera.eye, mesh.above(0, 40, 0));
    };
    for (let k = 0; k < 50; k++) camera.zoom(0.8);
    assert.ok(behind() < WIDTH);
    for (let k = 0; k < 50; k++) camera.zoom(1.25);
    assert.ok(behind() > 4 && behind() < 14);
});

test('por adentro de la cuerda va por el medio y no gira sobre sí misma', () => {
    const {knot, relaxer} = boarded('figureEight', 0), mesh = new TubeMesh(knot), camera = new RideCamera();
    let last = null;
    for (let k = 0; k < 900; k++) {
        relaxer.step();
        mesh.update(0.36);
        const travelled = 6.4 * FRAME * k;
        camera.follow(mesh, RopeShape.TUBE, 0.36, travelled, FRAME);
        assert.ok(gap(camera.eye, mesh.center(0, travelled - camera.behind)) < 1e-9);
        const {basis} = camera;
        // Lo que gira alrededor de hacia dónde mira
        if (last) assert.ok(Math.abs(dot(last.up, basis.right)) < 0.01, `cuadro ${k}`);
        last = basis;
    }
});

test('la pared de adentro va del tramo más cercano al más lejano, y es solo la de esa cuerda', () => {
    const {knot} = boarded('borromean', 0), mesh = new TubeMesh(knot), size = mesh.section.faces.length * 6;
    mesh.update(0.36);
    const eye = mesh.center(1, 20), wall = mesh.nearestFirst(1, eye);
    assert.equal(wall.length, mesh.indices.length * knot.components[1].count / knot.vertexCount);
    assert.ok(wall.every((i) => mesh.vertices[i * VERTEX_FLOATS + 7] === 1), 'de la segunda');
    const far = (k) => gap(eye, [0, 1, 2].map((c) => mesh.vertices[wall[k * size] * VERTEX_FLOATS + c]));
    assert.ok(far(0) < 1 && far(wall.length / size - 1) > 5);
});

test('desde la canica misma, esa no se dibuja', () => {
    const {knot} = boarded('borromean', 0), mesh = new TubeMesh(knot);
    mesh.update(0.36);
    const all = innerMarblePieces(mesh, 0.36, 5), others = innerMarblePieces(mesh, 0.36, 5, 1);
    assert.equal(others.length, all.length * 2 / 3);
});

test('por las cuentas va por encima de la canica, que las tapa', () => {
    const {knot} = boarded('figureEight', 0), mesh = new TubeMesh(knot), camera = new RideCamera(), radius = 0.36;
    mesh.update(radius);
    const [marble] = [beadMarblePieces(mesh, radius, 5)], size = marble[6];
    assert.ok(size > radius);
    for (let k = 0; k < 50; k++) camera.zoom(0.8);
    camera.follow(mesh, RopeShape.BEADS, radius, 5, FRAME);
    const distance = gap(camera.eye, mesh.center(0, 5));
    assert.ok(distance > size + 0.1 && distance < 4 * radius, `${distance}`);
});
