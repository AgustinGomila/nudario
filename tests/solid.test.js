/** La cuerda como sólido, y sus archivos. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Relaxer, Repulsion} from '../src/core/dynamics/relaxer.js';
import {buildKnot, CATALOG} from '../src/core/knots/catalog.js';
import {findEntry} from '../src/core/knots/entries.js';
import {toObj, toStl} from '../src/render/solid-files.js';
import {buildSolid, strandGap} from '../src/render/solid.js';
import {fileName} from '../src/ui/export-dialog.js';
import {STRINGS} from '../src/ui/strings.js';

const RADIUS = 0.3, SIZE = 80;
const relaxed = (id, repulsion = Repulsion.NEAR, steps = 400) => {
    const knot = buildKnot(findEntry(id)), relaxer = new Relaxer(knot);
    relaxer.repulsion = repulsion;
    for (let k = 0; k < steps; k++) relaxer.step();
    return knot;
};
/** Volumen encerrado: positivo si las caras miran para afuera. `corner`: vértice k de la lista de triángulos. */
const volumeOf = (count, corner) => {
    let six = 0;
    for (let k = 0; k < count; k += 3) {
        const [a, b, c] = [corner(k), corner(k + 1), corner(k + 2)];
        six += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2])
            + a[2] * (b[0] * c[1] - b[1] * c[0]);
    }
    return six / 6;
};

test('cada cuerda es un sólido cerrado, con las caras para afuera y el volumen de un tubo', () => {
    for (const {id} of CATALOG) {
        const knot = relaxed(id), {positions, normals, parts, scale} = buildSolid(knot, RADIUS, SIZE);
        assert.equal(parts.length, knot.components.length);
        assert.ok(positions.every(Number.isFinite) && normals.length === positions.length);
        const edges = new Map();
        let volume = 0;
        for (const part of parts) {
            for (let k = 0; k < part.length; k++) {
                const from = part[k], to = part[k % 3 === 2 ? k - 2 : k + 1], key = `${from},${to}`;
                assert.ok(!edges.has(key), `${id}: lado repetido`);
                edges.set(key, true);
            }
            volume += volumeOf(part.length, (k) => positions.subarray(3 * part[k], 3 * part[k] + 3));
        }
        // Cerrado: cada lado lo comparten dos caras, que lo recorren al revés
        for (const key of edges.keys()) assert.ok(edges.has(key.split(',').reverse().join()), `${id}: lado abierto`);
        // El anillo es un polígono de 16 lados: algo menos que el círculo
        const expected = Math.PI * RADIUS ** 2 * knot.length() * scale ** 3;
        assert.ok(volume > 0.9 * expected && volume < 1.03 * expected, `${id}: ${volume / expected}`);
    }
});

test('mide lo pedido y se apoya en el piso', () => {
    const {positions} = buildSolid(relaxed('trefoil'), RADIUS, SIZE);
    const sides = [0, 1, 2].map((c) => positions.filter((_, i) => i % 3 === c))
        .map((v) => [Math.min(...v), Math.max(...v)]);
    assert.ok(Math.abs(Math.max(...sides.map(([low, high]) => high - low)) - SIZE) < 1e-6);
    assert.ok(Math.abs(sides[1][0]) < 1e-9);
});

test('STL: el tamaño justo, la z para arriba y las normales hacia afuera', () => {
    const solid = buildSolid(relaxed('hopf'), RADIUS, SIZE), view = new DataView(toStl(solid));
    const triangles = view.getUint32(80, true), at = (t, i) => view.getFloat32(84 + 50 * t + 4 * i, true);
    assert.equal(triangles, solid.parts.reduce((sum, part) => sum + part.length / 3, 0));
    assert.equal(view.byteLength, 84 + 50 * triangles);
    const corner = (k) => [0, 1, 2].map((c) => at(Math.floor(k / 3), 3 + 3 * (k % 3) + c));
    assert.ok(volumeOf(3 * triangles, corner) > 0);
    let lowest = Infinity;
    for (let k = 0; k < 3 * triangles; k++) lowest = Math.min(lowest, corner(k)[2]);
    assert.ok(Math.abs(lowest) < 1e-4);
    for (let t = 0; t < triangles; t += 97) {
        const normal = [0, 1, 2].map((i) => at(t, i)), [v] = [solid.parts[0][3 * t]];
        assert.ok(Math.abs(Math.hypot(...normal) - 1) < 1e-4);
        if (v === undefined) break;
        const [x, y, z] = solid.normals.subarray(3 * v, 3 * v + 3);
        assert.ok(normal[0] * x - normal[1] * z + normal[2] * y > 0.8);
    }
});

test('OBJ: un objeto por cuerda, con índices que existen', () => {
    const solid = buildSolid(relaxed('borromean'), RADIUS, SIZE), lines = toObj(solid, 'anillos').split('\n');
    const count = (start) => lines.filter((line) => line.startsWith(start)).length;
    assert.deepEqual(lines.filter((line) => line.startsWith('o ')), ['o anillos-1', 'o anillos-2', 'o anillos-3']);
    assert.equal(count('v '), solid.positions.length / 3);
    assert.equal(count('vn '), count('v '));
    assert.equal(count('f '), solid.parts.reduce((sum, part) => sum + part.length / 3, 0));
    const used = lines.filter((line) => line.startsWith('f '))
        .flatMap((line) => [...line.matchAll(/(\d+)\/\//g)].map(([, v]) => Number(v)));
    assert.equal(used.reduce((a, b) => Math.min(a, b)), 1);
    assert.equal(used.reduce((a, b) => Math.max(a, b)), count('v '));
});

test('lugar entre hebras: el de un anillo suelto, el de dos enganchados y el de una cuerda demasiado gruesa', () => {
    const hopf = relaxed('hopf');
    assert.ok(strandGap(hopf, 0.1) > 0);
    assert.ok(Math.abs(strandGap(hopf, 0.1) - strandGap(hopf, 0.2) - 0.2) < 1e-9);
    // Con la repulsión lejana el ocho se aprieta hasta que las hebras se apoyan
    const tight = relaxed('figureEight', Repulsion.FAR, 1500);
    assert.ok(strandGap(tight, 0.36) < 0.1 && strandGap(tight, 0.5) < 0);
    assert.equal(strandGap(relaxed('knot-0-1'), 0.3), Infinity);
    const say = (gap) => STRINGS.export.sizes({size: 80, thickness: 3.21, gap});
    assert.match(say(1.26), /80 mm.* 3,2 mm.*al menos 1,3 mm\.$/);
    assert.match(say(0.1), /casi se tocan.*bajá el grosor/);
    assert.match(say(-1), /se superponen/);
    assert.match(say(Infinity), /de grosor\.$/);
});

test('nombres de archivo', () => {
    assert.deepEqual(['Trébol', 'Tórico (3, 4)', 'Nudo 8₁₂', 'Enlace 7²₄', 'Tu dibujo'].map(fileName),
        ['trebol', 'torico-3-4', 'nudo-8-12', 'enlace-7-2-4', 'tu-dibujo']);
});
