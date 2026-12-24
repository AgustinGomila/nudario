/** Lo que no cambia al manipular el nudo: el largo de la cuerda, y el lugar en que está. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {Relaxer, Repulsion} from '../src/core/dynamics/relaxer.js';
import {buildKnot, CATALOG, catalogEntry} from '../src/core/knots/catalog.js';
import {alexanderPolynomial} from '../src/core/topology/alexander.js';
import {ProjectionRoom} from '../src/render/projection-room.js';
import {DEFAULT_VIEW} from '../src/ui/view-options.js';

/** Hasta dónde se tira en las pruebas, en lados: mucho más lejos que las paredes. */
const FAR = 60;
const DIAMETER = 2 * DEFAULT_VIEW.radius;
/** Lo que puede cambiar el largo de la cuerda entera: lo más, tirante entre un punto fijo y la mano. */
const TOLERANCE = 0.05;

const relaxerOf = (entry) => {
    const relaxer = new Relaxer(buildKnot(entry));
    relaxer.diameter = DIAMETER;
    return relaxer;
};
const steps = (relaxer, count) => {
    for (let k = 0; k < count; k++) relaxer.step();
};
const reach = ({positions}) => positions.reduce((most, v) => Math.max(most, Math.abs(v)), 0);

test('la cuerda mide siempre lo mismo: acomodada, tirando de ella, con pulsos o con mucha repulsión', () => {
    const treatments = {
        settled: () => {
        },
        pulled: (relaxer) => {
            relaxer.pull = {vertex: 0, target: [FAR, FAR, 0]};
        },
        pinned: (relaxer) => {
            relaxer.pinned.add(40);
            relaxer.pull = {vertex: 0, target: [-FAR, FAR, 0]};
        },
        far: (relaxer) => {
            relaxer.repulsion = Repulsion.FAR;
        },
        strong: (relaxer) => {
            relaxer.repulsionStrength = 4;
        },
        waved: (relaxer) => {
            relaxer.wave = {amplitude: 2, length: 20, period: 100, pulses: 2};
        },
    };
    for (const id of ['trefoil', 'borromean', 'tangledCircle']) {
        for (const [name, treat] of Object.entries(treatments)) {
            const relaxer = relaxerOf(catalogEntry(id)), length = relaxer.knot.length();
            steps(relaxer, 200);
            treat(relaxer);
            for (let k = 0; k < 10; k++) {
                steps(relaxer, 40);
                const ratio = relaxer.knot.length() / length;
                assert.ok(Math.abs(ratio - 1) < TOLERANCE, `${id}, ${name}: ${ratio}`);
            }
        }
    }
});

test('ningún nudo pasa de las paredes, ni se rompe contra ellas', () => {
    for (const entry of CATALOG) {
        const relaxer = relaxerOf(entry), {knot} = relaxer;
        relaxer.bounds = 1.2 * knot.radius();
        relaxer.pull = {vertex: 0, target: [FAR, -FAR, FAR]};
        for (let k = 0; k < 8; k++) {
            steps(relaxer, 50);
            assert.ok(reach(knot) <= relaxer.bounds - DIAMETER / 2 + 1e-9, entry.id);
        }
        assert.deepEqual(alexanderPolynomial(knot), entry.alexander, entry.id);
    }
});

test('el tamaño del lugar no depende de la forma, y cada nudo entra acomodado', () => {
    for (const {id, alexander} of CATALOG) {
        const session = new KnotSession(), room = new ProjectionRoom();
        session.load(id);
        session.diameter = DIAMETER;
        room.measure(session.knot, session.shapeFloors.crossings === 0);
        room.fit(0, true);
        const {halfSize} = room;
        session.bounds = halfSize;
        session.advance(900, Infinity);
        assert.ok(reach(session.knot) < 0.9 * halfSize, `${id} (${alexander}): no llega a las paredes`);
        room.fit(0);
        assert.equal(room.halfSize, halfSize);
    }
});

test('el lugar crece solo si el nudo pasa a ser otro que no entraría abierto, o en 4D', () => {
    const room = new ProjectionRoom(), knot = buildKnot(catalogEntry('torus34'));
    room.measure(knot, false);
    const {size} = room;
    room.measure(knot, false, size);
    assert.equal(room.size, size);
    room.measure(knot, true, size);
    assert.ok(room.size > knot.vertexCount / (2 * Math.PI), 'entra el círculo');
    room.fit(0, true);
    const {halfSize} = room;
    room.fit(2 * halfSize);
    assert.ok(room.halfSize > 2 * halfSize);
});
