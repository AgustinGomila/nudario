/** La cuerda como cinta: que cierre, sus bordes, y que quede pegada al nudo cuando se mueve. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Relaxer, Repulsion} from '../src/core/dynamics/relaxer.js';
import {rotateVectors} from '../src/core/geometry/rotation.js';
import {cross, dot} from '../src/core/geometry/vectors.js';
import {splitTwist, writheChanges, writhes} from '../src/core/geometry/writhe.js';
import {buildKnot, CATALOG, catalogEntry} from '../src/core/knots/catalog.js';
import {Knot} from '../src/core/knots/knot.js';
import {alexanderPolynomial} from '../src/core/topology/alexander.js';
import {findCrossings, linkingNumber} from '../src/core/topology/crossings.js';
import {lapsToReturn, marblePieces, paintedTrail} from '../src/render/marble.js';
import {paintedArrows} from '../src/render/paint.js';
import {RibbonMesh, RibbonPlane, THICKNESS} from '../src/render/ribbon-mesh.js';
import {buildSolid} from '../src/render/solid.js';
import {VERTEX_FLOATS} from '../src/render/tube-mesh.js';

const HALF_WIDTH = 0.6;
/** Puntos de la sección en una esquina de la cinta y en la opuesta. */
const CORNERS = Object.freeze([0, 4]);

const circle = () => Knot.fromCurves([Array.from({length: 100}, (_, i) => (
    [Math.cos(2 * Math.PI * i / 100), Math.sin(2 * Math.PI * i / 100), 0]))], 100);
const ribbonOf = (knot, halfTurns, plane = RibbonPlane.FLAT) => {
    const mesh = new RibbonMesh(knot, plane);
    mesh.setHalfTurns(halfTurns);
    mesh.update(HALF_WIDTH);
    return mesh;
};
const point = ({vertices, section}, ring, corner, from = 0) => {
    const o = (ring * section.points.length + corner) * VERTEX_FLOATS + from;
    return [...vertices.subarray(o, o + 3)];
};
const edge = (mesh, corner) => {
    const rings = mesh.vertices.length / VERTEX_FLOATS / mesh.section.points.length - 1;
    return Array.from({length: rings}, (_, ring) => point(mesh, ring, corner));
};
/** Cuántas vueltas da un borde alrededor del otro. */
const edgesLinking = (mesh) => {
    const edges = Knot.fromCurves(CORNERS.map((corner) => edge(mesh, corner)), 1200);
    return linkingNumber(findCrossings(edges, [0.31, 0.52, 0.79]), 0, 1);
};

/** Enroscamiento: la suma de los signos de los cruces, promediada entre direcciones repartidas en la esfera. */
const seenWrithe = (knot, directions = 600) => {
    let sum = 0;
    for (let k = 0; k < directions; k++) {
        const z = 1 - (2 * k + 1) / directions, angle = k * Math.PI * (3 - Math.sqrt(5)), r = Math.sqrt(1 - z * z);
        const crossings = findCrossings(knot, [r * Math.cos(angle), r * Math.sin(angle), z]);
        sum += crossings.reduce((total, {sign}) => total + sign, 0);
    }
    return sum / directions;
};

test('la cinta cierra: con medios giros impares, un borde sigue en el otro', () => {
    for (const {id} of CATALOG) {
        for (const plane of Object.values(RibbonPlane)) {
            for (const halfTurns of [-3, 0, 1, 2, 8]) {
                const mesh = ribbonOf(buildKnot(catalogEntry(id)), halfTurns, plane), size = mesh.section.points.length;
                const last = mesh.vertices.length / VERTEX_FLOATS / size - 1;
                const first = last - 3 * mesh._knot.components.at(-1).count;
                for (let corner = 0; corner < size; corner++) {
                    const other = (corner + (halfTurns % 2 ? size / 2 : 0)) % size;
                    point(mesh, last, corner).forEach((v, c) => (
                        assert.ok(Math.abs(v - point(mesh, first, other)[c]) < 1e-4, `${id}, ${halfTurns}`)));
                }
            }
        }
    }
});

test('el borde de una cinta circular con tres medios giros es un trébol; con uno, un círculo', () => {
    const border = (halfTurns) => {
        const mesh = ribbonOf(circle(), halfTurns);
        return alexanderPolynomial(Knot.fromCurves([CORNERS.flatMap((corner) => edge(mesh, corner))], 600));
    };
    assert.deepEqual(border(3), catalogEntry('trefoil').alexander);
    assert.deepEqual(border(-3), catalogEntry('trefoil').alexander);
    assert.deepEqual(border(1), [1]);
});

test('los medios giros se cuentan a la derecha: dos son una vuelta de un borde alrededor del otro', () => {
    for (const halfTurns of [-4, -2, 0, 2, 6]) {
        assert.equal(edgesLinking(ribbonOf(circle(), halfTurns)), halfTurns / 2);
    }
});

test('enlace = torsión + enroscamiento, también mientras el círculo se desenreda', () => {
    const knot = buildKnot(catalogEntry('tangledCircle')), relaxer = new Relaxer(knot), mesh = ribbonOf(knot, 0);
    const linking = edgesLinking(mesh), [before] = mesh.twists;
    const check = () => {
        const sum = mesh.twists[0] / (2 * Math.PI) + seenWrithe(knot);
        assert.equal(edgesLinking(mesh), linking);
        assert.ok(Math.abs(sum - linking) < 0.1, `${sum}, ${linking}`);
    };
    check();
    relaxer.repulsion = Repulsion.FAR;
    for (let k = 0; k < 500; k++) {
        for (let step = 0; step < 6; step++) relaxer.step();
        mesh.update(HALF_WIDTH);
    }
    check();
    assert.ok(Math.abs(mesh.twists[0]) > Math.abs(before) + Math.PI, `${before} → ${mesh.twists[0]}`);
});

test('el enroscamiento es el que se cuenta mirando desde muchas direcciones, y en el espejo es el opuesto', () => {
    for (const id of ['trefoil', 'figureEight', 'tangledCircle', 'cinquefoil']) {
        const knot = buildKnot(catalogEntry(id)), [exact] = writhes(knot);
        assert.ok(Math.abs(exact - seenWrithe(knot, 1500)) < 0.03, `${id}: ${exact}, ${seenWrithe(knot, 1500)}`);
        for (let i = 0; i < knot.positions.length; i += 3) knot.positions[i] *= -1;
        assert.ok(Math.abs(exact + writhes(knot)[0]) < 1e-9, id);
    }
    assert.ok(Math.abs(writhes(circle())[0]) < 1e-9);
});

test('la suma no cambia al moverse, tampoco con los pulsos más fuertes', () => {
    for (const [id, halfTurns] of [['trefoil', 1], ['tangledCircle', 0], ['borromean', 3], ['cinquefoil', -2]]) {
        const knot = buildKnot(catalogEntry(id)), relaxer = new Relaxer(knot), mesh = ribbonOf(knot, halfTurns);
        const {sum} = splitTwist(writhes(knot), halfTurns, mesh.twists);
        assert.ok(Number.isInteger(sum - knot.components.length * halfTurns / 2), id);
        relaxer.wave = {amplitude: 3, length: 8, period: 20, pulses: 4};
        for (let k = 0; k < 300; k++) {
            for (let step = 0; step < 6; step++) relaxer.step();
            mesh.update(HALF_WIDTH);
            assert.equal(splitTwist(writhes(knot), halfTurns, mesh.twists).sum, sum, `${id}, cuadro ${k}`);
        }
    }
});

test('lo que cambia el enroscamiento sale del área que barren los lados, sin contarlo entero', () => {
    for (const id of ['trefoil', 'tangledCircle', 'whitehead']) {
        const knot = buildKnot(catalogEntry(id)), relaxer = new Relaxer(knot);
        relaxer.wave = {amplitude: 3, length: 8, period: 20, pulses: 4};
        let before = knot.positions.slice(), last = writhes(knot), most = 0;
        for (let k = 0; k < 200; k++) {
            relaxer.step();
            const now = writhes(knot), changes = writheChanges(knot, before);
            changes?.forEach((change, c) => {
                most = Math.max(most, Math.abs(change));
                assert.ok(Math.abs(now[c] - last[c] - change) < 1e-9, `${id}, paso ${k}: ${change}`);
            });
            before = knot.positions.slice();
            last = now;
        }
        assert.ok(most > 0.01, `${id}: cambia, ${most}`);
    }
});

test('con un movimiento muy brusco se cuenta entero, y la suma tampoco cambia', () => {
    const knot = buildKnot(catalogEntry('trefoil')), relaxer = new Relaxer(knot), mesh = ribbonOf(knot, 1);
    const {sum} = splitTwist(writhes(knot), 1, mesh.twists), before = knot.positions.slice();
    relaxer.wave = {amplitude: 4, length: 8, period: 20, pulses: 4};
    for (let step = 0; step < 200; step++) relaxer.step();
    assert.equal(writheChanges(knot, before), null, 'demasiado para seguirlo');
    mesh.update(HALF_WIDTH);
    assert.equal(splitTwist(writhes(knot), 1, mesh.twists).sum, sum);
    // Girar entera, por más que sea, no la tuerce: tan doblada, lo que se mide cambia apenas
    rotateVectors(knot.positions, [0, 0.6, 0.8], 2.5);
    const [twist] = mesh.twists;
    mesh.update(HALF_WIDTH);
    assert.ok(Math.abs(mesh.twists[0] - twist) < 0.5);
});

test('donde la cuerda se atraviesa, la cinta no se tuerce de golpe, y la suma cambia de a dos', () => {
    // El mismo rulo, con la hebra que cruza por arriba y después por abajo
    const VERTICES = 120, loop = (height) => Array.from({length: VERTICES}, (_, i) => {
        const t = 2 * Math.PI * i / VERTICES;
        return [Math.sin(t), Math.sin(2 * t), height * Math.cos(t)];
    });
    const [knot, other] = [0.2, -0.2].map((height) => Knot.fromCurves([loop(height)], VERTICES));
    const mesh = ribbonOf(knot, 0), before = splitTwist(writhes(knot), 0, mesh.twists);
    mesh.passing = true;
    knot.positions.set(other.positions);
    mesh.update(HALF_WIDTH);
    const after = splitTwist(writhes(knot), 0, mesh.twists);
    assert.equal(Math.abs(after.sum - before.sum), 2);
    assert.ok(Math.abs(after.twist - before.twist) < 1, `${before.twist} → ${after.twist}`);
});

test('donde no hay pulsos, casi no hay que corregir la torsión que se mide', () => {
    for (const id of ['trefoil', 'tangledCircle', 'cinquefoil']) {
        const knot = buildKnot(catalogEntry(id)), relaxer = new Relaxer(knot), mesh = ribbonOf(knot, 0);
        for (let k = 0; k < 100; k++) {
            for (let step = 0; step < 6; step++) relaxer.step();
            mesh.update(HALF_WIDTH);
            const {twist} = splitTwist(writhes(knot), 0, mesh.twists), measured = mesh.twists[0] / (2 * Math.PI);
            assert.ok(Math.abs(twist - measured) < 0.05, `${id}: ${twist}, ${measured}`);
        }
    }
});

test('gira con el nudo entero, y quieto no rueda', () => {
    const knot = buildKnot(catalogEntry('trefoil')), relaxer = new Relaxer(knot);
    for (let k = 0; k < 600; k++) relaxer.step();
    const mesh = ribbonOf(knot, 1), before = mesh.vertices.slice(), size = Math.max(...before.map(Math.abs));
    const drift = () => Math.max(...mesh.vertices.map((v, k) => (k % VERTEX_FLOATS < 3 ? Math.abs(v - before[k]) : 0)));
    for (let k = 0; k < 200; k++) mesh.update(HALF_WIDTH);
    assert.ok(drift() < 1e-5 * size, `quieto: ${drift()}`);
    const axis = [0.6, 0, 0.8];
    for (let k = 0; k < 90; k++) {
        knot.rotate(axis, Math.PI / 45);
        mesh.update(HALF_WIDTH);
    }
    assert.ok(drift() < 0.01, `una vuelta entera: ${drift()}`);
});

test('mientras gira el nudo entero, la cinta no se corre de la cuerda en ningún cuadro', () => {
    const knot = buildKnot(catalogEntry('trefoil')), relaxer = new Relaxer(knot);
    for (let k = 0; k < 600; k++) relaxer.step();
    // En diagonal, el eje de la escena menos alineado con la cuerda cambia tres veces por vuelta
    const mesh = ribbonOf(knot, 1), axis = [1, 1, 1].map((v) => v / Math.sqrt(3)), angle = Math.PI / 90;
    const places = () => Float64Array.from(mesh.vertices.filter((_, k) => k % VERTEX_FLOATS < 3));
    for (let k = 0; k < 180; k++) {
        const expected = places();
        rotateVectors(expected, axis, angle);
        knot.rotate(axis, angle);
        mesh.update(HALF_WIDTH);
        const shift = places().reduce((most, v, i) => Math.max(most, Math.abs(v - expected[i])), 0);
        assert.ok(shift < 1e-5, `cuadro ${k}: ${shift}`);
    }
});

test('acostada queda sobre el plano de la cuerda, y de canto, perpendicular', () => {
    const across = (plane) => {
        const mesh = ribbonOf(circle(), 0, plane), xs = edge(mesh, 0).map(([, , z]) => Math.abs(z));
        return Math.max(...xs) / HALF_WIDTH;
    };
    assert.ok(across(RibbonPlane.FLAT) < 0.2 && across(RibbonPlane.UPRIGHT) > 0.9);
});

test('la canica vuelve al comienzo con dos vueltas si hay una sola cara, y con una si hay dos', () => {
    for (const plane of Object.values(RibbonPlane)) {
        for (const halfTurns of [-1, 0, 1, 2, 3]) {
            const mesh = ribbonOf(buildKnot(catalogEntry('trefoil')), halfTurns, plane), [length] = mesh.lengths;
            const at = (travelled) => [...marblePieces(mesh, 2 * HALF_WIDTH, travelled).subarray(1, 3)];
            const gap = (a, b) => Math.hypot(...a.map((v, c) => v - b[c]));
            const laps = lapsToReturn(halfTurns);
            assert.equal(laps, halfTurns % 2 ? 2 : 1);
            assert.ok(gap(at(0), at(laps * length)) < 1e-4, `${plane}, ${halfTurns}`);
            // Rueda sin saltos, tampoco al pasar de una vuelta a la otra
            for (let k = 0; k < 2 * length; k += 0.5) {
                const [a, b] = [k, k + 0.5].map((v) => mesh.above(0, v, HALF_WIDTH / 2));
                assert.ok(gap(a, b) < 1.2, `${plane}, ${halfTurns}: ${gap(a, b)}`);
            }
            if (laps === 2) assert.ok(gap(mesh.above(0, 0, 0.5), mesh.above(0, length, 0.5)) > 0.99, 'del otro lado');
        }
    }
});

test('la estela dura una vuelta y se desvanece; si hay dos caras, no se pisa', () => {
    const width = 2 * HALF_WIDTH;
    for (const plane of Object.values(RibbonPlane)) {
        for (const [halfTurns, laps] of [[1, 1.25], [2, 1]]) {
            const mesh = ribbonOf(circle(), halfTurns, plane), [length] = mesh.lengths;
            // Lo que mide el medio de la franja, y su opacidad en cada punta
            const trail = (travelled) => {
                const paint = paintedTrail(mesh, width, travelled), vertices = paint.length / VERTEX_FLOATS;
                const opacity = (v) => paint[v * VERTEX_FLOATS + VERTEX_FLOATS - 1];
                return {pieces: vertices, tail: opacity(0), head: opacity(vertices - 1)};
            };
            const perSide = trail(10).pieces / 10;
            assert.equal(trail(0.5).head, 1);
            for (const travelled of [length, 2 * length, 7.3 * length]) {
                const {pieces, tail, head} = trail(travelled), expected = Math.min(travelled, laps * length);
                assert.ok(Math.abs(pieces / perSide - expected) < 1, `${plane}, ${halfTurns}: ${pieces / perSide}`);
                assert.equal(head, 1);
                assert.ok(expected < laps * length || tail < 1e-6, `${tail}`);
            }
        }
    }
});

test('las flechas van en todas las caras de la cinta, apoyadas y sin pasarse del borde', () => {
    const knot = circle(), half = HALF_WIDTH;
    for (const [plane, faces] of [[RibbonPlane.FLAT, 2], [RibbonPlane.UPRIGHT, 2], [RibbonPlane.CROSS, 8]]) {
        const mesh = ribbonOf(knot, 1, plane), long = 5;
        assert.equal(mesh.faces().length, faces);
        for (const face of mesh.faces()) {
            for (const across of [-face.reach, 0, face.reach]) {
                const at = mesh.on(0, 20, face, across, 0), o = 3 * 60, side = [...mesh._sides.subarray(o, o + 3)];
                const other = cross([...mesh._tangent.subarray(o, o + 3)], side);
                const away = [0, 1, 2].map((c) => at[c] - mesh._path[o + c]);
                const [x, y] = [side, other].map((axis) => Math.abs(dot(away, axis)) / half);
                const [thin, wide] = x < y ? [x, y] : [y, x];
                assert.ok(wide < 1 && (plane === RibbonPlane.CROSS ? wide > THICKNESS : true), `${plane}: ${wide}`);
                assert.ok(Math.abs((plane === RibbonPlane.FLAT ? y : plane === RibbonPlane.UPRIGHT ? x : thin)
                    - THICKNESS) < 1e-6, plane);
            }
        }
        assert.ok(paintedArrows(mesh, long, [0, 0, 9]).every(Number.isFinite));
    }
});

test('se exporta como un sólido cerrado, también la banda de Möbius', () => {
    for (const id of ['trefoil', 'hopf']) {
        for (const plane of Object.values(RibbonPlane)) {
            for (const halfTurns of [0, 1, 2, 3]) {
                const {positions, parts} = buildSolid(buildKnot(catalogEntry(id)), 0.3, 80,
                    {width: 2 * HALF_WIDTH, halfTurns, plane});
                const name = (v) => [...positions.subarray(3 * v, 3 * v + 3)].map((x) => x.toFixed(3)).join(' ');
                for (const part of parts) {
                    const sides = new Set();
                    for (let k = 0; k < part.length; k++) {
                        const key = `${name(part[k])}>${name(part[k % 3 === 2 ? k - 2 : k + 1])}`;
                        assert.ok(!sides.has(key), 'lado repetido');
                        sides.add(key);
                    }
                    for (const key of sides) assert.ok(sides.has(key.split('>').reverse().join('>')), 'lado abierto');
                }
            }
        }
    }
});
