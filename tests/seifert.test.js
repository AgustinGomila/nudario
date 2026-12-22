import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {KnotSurface} from '../src/app/knot-surface.js';
import {SolidAngle} from '../src/core/geometry/solid-angle.js';
import {CATALOG} from '../src/core/knots/catalog.js';
import {Knot} from '../src/core/knots/knot.js';
import {genusBound, seifertSurface} from '../src/core/topology/seifert-surface.js';
import {farthestFirst} from '../src/render/surface-renderer.js';
import {STRINGS} from '../src/ui/strings.js';

/** Género de cada nudo del catálogo, de las tablas publicadas. */
const GENUS = {
    trefoil: 1, figureEight: 1, cinquefoil: 2, threeTwist: 1, stevedore: 1, sixThree: 2, torus34: 3,
    hopf: 0, whitehead: 1, borromean: 1, tangledCircle: 0,
};
const still = () => 0;

function finish(work) {
    for (;;) {
        const {done, value} = work.next();
        if (done) return value;
    }
}

const ring = () => Knot.fromCurves([Array.from({length: 100}, (_, i) =>
    [Math.cos(i * Math.PI / 50), Math.sin(i * Math.PI / 50), 0])], 100);

test('ángulo sólido de un círculo: valor sobre el eje, y gradiente contra diferencias', () => {
    const knot = ring(), angle = new SolidAngle(knot), out = new Float64Array(2), radius = knot.radius();
    for (const height of [-20, -3, 2, 9, 40]) {
        angle.half(0, 0, height, out);
        const expected = 2 * Math.PI * (1 - Math.abs(height) / Math.hypot(height, radius));
        const measured = Math.abs(2 * Math.atan2(out[1], out[0]));
        assert.ok(Math.abs(measured - expected) < 0.01, `${height}: ${measured} ${expected}`);
    }
    const point = [4, -3, 5], gradient = new Float64Array(3), h = 1e-4;
    angle.gradient(...point, gradient);
    for (let c = 0; c < 3; c++) {
        const [before, after] = [-h, h].map((d) => {
            angle.half(...point.map((v, k) => v + (k === c ? d : 0)), out);
            return 2 * Math.atan2(out[1], out[0]);
        });
        assert.ok(Math.abs((after - before) / (2 * h) - gradient[c]) < 1e-5);
    }
});

test('la superficie de un círculo es un disco', () => {
    assert.deepEqual(finish(seifertSurface(ring())).shape, {pieces: 1, borders: 1, genus: 0});
});

test('en todo el catálogo tiene dos caras y a la cuerda como único borde', () => {
    let worst = 0;
    for (const {id} of CATALOG) {
        const session = new KnotSession();
        session.load(id);
        for (const steps of [0, 40, 400]) {
            session.advance(steps, Infinity, still);
            const {knot} = session, surface = finish(seifertSurface(knot)), {shape, triangles, positions} = surface;
            assert.equal(shape.pieces, 1, id);
            assert.equal(shape.borders, knot.components.length, id);
            assert.ok(Number.isInteger(shape.genus) && shape.genus >= session.genusBound, `${id}: ${shape.genus}`);
            assert.ok(positions.every(Number.isFinite) && surface.normals.every(Number.isFinite), id);
            // Dos triángulos vecinos recorren su lado en sentidos opuestos: la orientación nunca se contradice
            const sides = new Set();
            for (let i = 0; i < triangles.length; i++) {
                const next = i % 3 === 2 ? i - 2 : i + 1, key = triangles[i] * 2 ** 26 + triangles[next];
                assert.ok(!sides.has(key), id);
                sides.add(key);
            }
            // Sin pliegues: casi ningún triángulo mira al revés que la superficie
            let flipped = 0;
            for (let i = 0; i < triangles.length; i += 3) {
                const [a, b, c] = [0, 1, 2].map((k) => positions.subarray(3 * triangles[i + k], 3 * triangles[i + k] + 3));
                const u = [0, 1, 2].map((k) => b[k] - a[k]), w = [0, 1, 2].map((k) => c[k] - a[k]);
                const n = [0, 1, 2].map((k) => u[(k + 1) % 3] * w[(k + 2) % 3] - u[(k + 2) % 3] * w[(k + 1) % 3]);
                const inner = [0, 1, 2].map((k) => triangles[i + k]).filter((v) => v < surface.ropeStart);
                const facing = inner.reduce((sum, v) => sum + n[0] * surface.normals[3 * v]
                    + n[1] * surface.normals[3 * v + 1] + n[2] * surface.normals[3 * v + 2], 0);
                if (facing < -1e-3) flipped++;
            }
            worst = Math.max(worst, 3 * flipped / triangles.length);
            // Los lados sin pareja están sobre la cuerda, y la recorren entera
            const covered = new Set();
            for (const key of sides) {
                const a = Math.floor(key / 2 ** 26), b = key % 2 ** 26;
                if (sides.has(b * 2 ** 26 + a)) continue;
                assert.ok(a >= surface.ropeStart && b >= surface.ropeStart, id);
                covered.add(Math.floor(surface.ropeAt[a - surface.ropeStart] / 4));
            }
            assert.ok(covered.size >= Math.floor(knot.vertexCount / 4), id);
        }
    }
    assert.ok(worst < 0.01, String(worst));
});

test('la cota del polinomio da el género publicado, y el nudo relajado lo alcanza', () => {
    for (const {id} of CATALOG) {
        const session = new KnotSession();
        session.load(id);
        assert.equal(session.genusBound, GENUS[id], id);
        if (id === 'tangledCircle') continue;   // tarda mucho más en desenredarse
        session.advance(2000, Infinity, still);
        assert.equal(finish(seifertSurface(session.knot)).shape.genus, GENUS[id], id);
    }
    assert.equal(genusBound([], 2), null);
});

test('girar el nudo no rehace la superficie; moverlo sí, de a partes y con el borde pegado', () => {
    const session = new KnotSession(), holder = new KnotSurface();
    session.load('trefoil');
    holder.update(session.knot, session.frame, 0, still);
    const first = holder.surface;
    session.rotate([0.6, 0, 0.8], 1.3);
    for (let k = 0; k < 300; k++) holder.update(session.knot, session.frame, 0, still);
    assert.equal(holder.surface, first);

    session.advance(30, Infinity, still);
    let updates = 0;
    while (holder.surface === first) {
        holder.update(session.knot, session.frame, 0, still);
        const {positions, ropeStart, ropeAt} = holder.surface, at = 3 * ropeStart, f = session.frame;
        const scene = [0, 1, 2].map((c) => f[c] * positions[at] + f[3 + c] * positions[at + 1] + f[6 + c] * positions[at + 2]);
        const v = 3 * Math.floor(ropeAt[0]), p = session.knot.positions;
        assert.ok(Math.hypot(...scene.map((x, c) => x - p[v + c])) < 1.3);
        updates++;
    }
    assert.ok(updates > 10, String(updates));
});

test('los triángulos se dibujan del más lejano al más cercano', () => {
    const positions = Float32Array.from([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 5, 1, 0, 5, 0, 1, 5]);
    const triangles = Uint32Array.from([3, 4, 5, 0, 1, 2]);
    assert.deepEqual([...farthestFirst({positions, triangles}, [0, 0, 9])], [0, 1, 2, 3, 4, 5]);
    assert.deepEqual([...farthestFirst({positions, triangles}, [0, 0, -9])], [3, 4, 5, 0, 1, 2]);
});

test('texto del género', () => {
    assert.equal(STRINGS.surface({pieces: 1, genus: 1}, 1), 'Ahora: género 1, el menor posible.');
    assert.equal(STRINGS.surface({pieces: 1, genus: 3}, 1), 'Ahora: género 3. Ninguna puede tener menos de 1.');
    assert.equal(STRINGS.surface({pieces: 1, genus: 3}, null), 'Ahora: género 3.');
    assert.equal(STRINGS.surface({pieces: 2, genus: 0}, null), 'Ahora: 2 piezas separadas, con género 0 en total.');
});
