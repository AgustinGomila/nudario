/** Los textos escritos sobre las paredes: en la esquina libre, y al derecho desde donde se los mire. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildKnot, catalogEntry} from '../src/core/knots/catalog.js';
import {OrbitCamera} from '../src/render/orbit-camera.js';
import {ProjectionRoom} from '../src/render/projection-room.js';

const SIZE = Object.freeze({width: 1200, height: 800});
const knot = buildKnot(catalogEntry('trefoil'));

/** Una habitación y su cámara. */
function furnished() {
    const room = new ProjectionRoom(), camera = new OrbitCamera();
    room.measure(knot, false);
    room.fit(0, true);
    camera.aspect = SIZE.width / SIZE.height;
    camera.distance = 5 * room.halfSize;
    return {room, camera};
}

/** Dónde cae un píxel de la hoja, en la pantalla. */
const placed = (m, x, y) => [0, 1].map((r) => (m[r] * x + m[4 + r] * y + m[12 + r]) / (m[3] * x + m[7] * y + m[15]));

test('va adentro de la pared, contra la esquina que no toca a las otras, y nunca espejado ni cabeza abajo', () => {
    const {room, camera} = furnished();
    for (let yaw = 0.05; yaw < 2 * Math.PI; yaw += 0.3) {
        for (const pitch of [-1.2, -0.4, 0.3, 0.8, 1.4]) {
            Object.assign(camera, {yaw, pitch});
            room.update(knot, camera);
            for (const wall of room.walls) {
                const {origin, across, down, fromRight, fromBottom} = room.labelSheet(wall, camera);
                const name = `pared ${wall.axis}, ${yaw.toFixed(2)}, ${pitch}`;
                origin.forEach((v, c) => {
                    const free = (c === wall.axis ? -1 : 1) * room.walls[c].side;
                    assert.ok(v * free > 0.9 * room.halfSize && v * free <= room.halfSize, name);
                });
                // El texto crece hacia adentro
                const inward = origin.map((v, c) => v + (fromRight ? -50 : 50) * across[c]
                    + (fromBottom ? -20 : 20) * down[c]);
                assert.ok(inward.every((v) => Math.abs(v) <= room.halfSize), name);
                const m = camera.flatten({origin, across, down}, SIZE);
                const [start, right, below] = [placed(m, 0, 0), placed(m, 1, 0), placed(m, 0, 1)];
                const [a, b, c, d] = [right[0] - start[0], right[1] - start[1], below[0] - start[0],
                    below[1] - start[1]];
                assert.ok(a * d - b * c > 0, `${name}: no está espejado`);
                // Muy de costado, la perspectiva puede inclinar cualquier cosa, y casi no se ve
                if (wall.fade === 1) assert.ok(d > 0, `${name}: no está cabeza abajo`);
            }
        }
    }
});

test('la matriz lleva cada píxel del texto a donde la cámara ve ese punto de la pared', () => {
    const {room, camera} = furnished();
    room.update(knot, camera);
    for (const wall of room.walls) {
        const sheet = room.labelSheet(wall, camera), matrix = camera.flatten(sheet, SIZE);
        const {x, y} = camera.project(sheet.origin.map((v, c) => v + 30 * sheet.across[c] + 12 * sheet.down[c]));
        const [left, top] = placed(matrix, 30, 12);
        assert.ok(Math.abs(left - (x + 1) * SIZE.width / 2) < 0.01, `${left}`);
        assert.ok(Math.abs(top - (1 - y) * SIZE.height / 2) < 0.01, `${top}`);
    }
    const behind = camera.eye.map((v) => 2 * v);
    assert.equal(camera.flatten({origin: behind, across: [1, 0, 0], down: [0, -1, 0]}, SIZE), null, 'detrás del ojo');
});

test('en el piso, el texto no titila entre dos bordes al mover apenas la vista', () => {
    const {room, camera} = furnished(), directions = new Set();
    for (let k = 0; k < 40; k++) {
        camera.yaw = Math.PI / 4 + (k % 2 ? 0.05 : -0.05);
        room.update(knot, camera);
        directions.add(room.labelSheet(room.walls[1], camera).across.map((v) => Math.round(Math.sign(v))).join());
    }
    assert.equal(directions.size, 1);
});
