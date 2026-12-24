import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {KnotSurface} from '../src/app/knot-surface.js';
import {SolidAngle} from '../src/core/geometry/solid-angle.js';
import {buildKnot, CATALOG} from '../src/core/knots/catalog.js';
import {Knot} from '../src/core/knots/knot.js';
import {RopeFinder} from '../src/core/topology/seifert-mesh.js';
import {genusBound, seifertSurface} from '../src/core/topology/seifert-surface.js';
import {farthestFirst} from '../src/render/surface-renderer.js';
import {STRINGS} from '../src/ui/strings.js';
import {random} from './helpers.js';

/** Género de cada nudo del catálogo, de las tablas publicadas. */
const GENUS = {
    trefoil: 1, figureEight: 1, cinquefoil: 2, threeTwist: 1, stevedore: 1, sixThree: 2, torus34: 3,
    hopf: 0, whitehead: 1, borromean: 1, tangledCircle: 0,
    brunnianChain: null,   // su polinomio es 0, que no dice nada
};
const still = () => 0;

function finish(work) {
    for (; ;) {
        const {done, value} = work.next();
        if (done) return value;
    }
}

/** Qué parte de los triángulos mira al revés que la superficie. */
function foldedShare(p, normals, triangles, ropeStart) {
    let folded = 0;
    for (let i = 0; i < triangles.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => p.subarray(3 * triangles[i + k], 3 * triangles[i + k] + 3));
        const u = [0, 1, 2].map((k) => b[k] - a[k]), w = [0, 1, 2].map((k) => c[k] - a[k]);
        const n = [0, 1, 2].map((k) => u[(k + 1) % 3] * w[(k + 2) % 3] - u[(k + 2) % 3] * w[(k + 1) % 3]);
        const inner = [0, 1, 2].map((k) => triangles[i + k]).filter((v) => v < ropeStart);
        const facing = inner.reduce((sum, v) => sum + n[0] * normals[3 * v] + n[1] * normals[3 * v + 1]
            + n[2] * normals[3 * v + 2], 0);
        if (facing < -1e-3) folded++;
    }
    return 3 * folded / triangles.length;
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
    const point = [4, -3, 5], both = new Float64Array(5), h = 1e-4;
    angle.halfAndGradient(...point, both);
    angle.half(...point, out);
    assert.deepEqual([...both.subarray(0, 2)], [...out]);
    const gradient = both.subarray(2);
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
            // Con polinomio 0 puede salir en más de una
            assert.ok(shape.pieces === 1 || session.genusBound === null, id);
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
            worst = Math.max(worst, foldedShare(positions, surface.normals, triangles, surface.ropeStart));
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
        // Uno tarda mucho más en desenredarse, y del otro no se sabe el género
        if (id === 'tangledCircle' || id === 'brunnianChain') continue;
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
        const scene = [0, 1, 2].map((c) => f[c] * positions[at] + f[3 + c] * positions[at + 1]
            + f[6 + c] * positions[at + 2]);
        const v = 3 * Math.floor(ropeAt[0]), p = session.knot.positions;
        assert.ok(Math.hypot(...scene.map((x, c) => x - p[v + c])) < 1.3);
        updates++;
    }
    assert.ok(updates > 10, String(updates));
});

test('mientras el nudo se relaja la superficie no se atrasa ni se pliega, tarde lo que tarde la malla', () => {
    for (const id of ['figureEight', 'sixThree', 'borromean']) {
        const session = new KnotSession(), holder = new KnotSurface(), both = new Float64Array(5);
        session.load(id);
        session.advance(60, Infinity, still);
        let worst = 0, folded = 0;
        for (let frame = 0; frame < 60; frame++) {
            session.advance(6, Infinity, still);
            // Unas 12 partes por cuadro: la malla nueva tarda varios
            let calls = 0;
            holder.update(session.knot, session.frame, 12, () => calls++);
            const {positions: p, normals, triangles, ropeStart} = holder.surface, angle = new SolidAngle(session.knot);
            const late = [];
            for (let v = 0; v < ropeStart; v += 5) {
                angle.halfAndGradient(p[3 * v], p[3 * v + 1], p[3 * v + 2], both);
                const [re, im, ...gradient] = both, off = 2 * Math.atan2(im, re) - 2.6 * Math.PI;
                late.push(Math.abs(off - 4 * Math.PI * Math.round(off / (4 * Math.PI))) / Math.hypot(...gradient));
            }
            worst = Math.max(worst, late.sort((a, b) => a - b)[Math.floor(0.95 * late.length)]);
            folded = Math.max(folded, foldedShare(p, normals, triangles, ropeStart));
        }
        assert.ok(worst < 0.1, `${id}: ${worst}`);
        assert.ok(folded < 0.01, `${id}: ${folded}`);
    }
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

test('con tirones violentos la malla no se rompe en picos', () => {
    for (const id of ['trefoil', 'borromean']) {
        const session = new KnotSession(), holder = new KnotSurface();
        session.load(id);
        session.advance(300, Infinity, () => 0);
        for (let frame = 0; frame < 90; frame++) {
            const turn = 0.35 * frame;
            session.grab(0, [14 * Math.cos(turn), 14 * Math.sin(turn), 6 * Math.sin(0.7 * turn)]);
            session.advance(6, Infinity, () => 0);
            // Como en la app, cada malla se reparte entre varios cuadros
            let clock = 0;
            holder.update(session.knot, session.frame, 20, () => clock++);
            const {positions: p, triangles} = holder.surface;
            let stretched = 0;
            triangles.forEach((a, i) => {
                const b = triangles[i % 3 === 2 ? i - 2 : i + 1];
                // Los cubos miden 1,25: un lado así de largo es un vértice que quedó lejos
                if (Math.hypot(p[3 * a] - p[3 * b], p[3 * a + 1] - p[3 * b + 1],
                    p[3 * a + 2] - p[3 * b + 2]) > 3) stretched++;
            });
            assert.ok(stretched < 0.005 * triangles.length, `${id}, cuadro ${frame}: ${stretched} lados estirados`);
        }
    }
});

test('el punto más cercano de la cuerda es el mismo que mirándola toda', () => {
    const next = random(7);
    for (const entry of CATALOG) {
        const knot = buildKnot(entry), {positions: p, vertexCount} = knot, finder = new RopeFinder(knot);
        for (let k = 0; k < 200; k++) {
            const point = [0, 1, 2].map(() => 30 * (next() - 0.5)), at = finder.nearest(...point);
            const distance = (side, t) => Math.hypot(...point.map((v, c) =>
                v - p[3 * side + c] - t * (p[3 * knot.next[side] + c] - p[3 * side + c])));
            const found = distance(Math.floor(at), at % 1);
            for (let side = 0; side < vertexCount; side++) {
                for (const t of [0, 0.25, 0.5, 0.75]) {
                    assert.ok(found <= distance(side, t) + 1e-9, `${entry.id}: ${at} contra ${side + t}`);
                }
            }
        }
    }
});
