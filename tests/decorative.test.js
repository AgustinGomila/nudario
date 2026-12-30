/** Los nudos decorativos: que cada adorno sea el nudo que dice la página, y que al soltarlo siga siéndolo. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Relaxer} from '../src/core/dynamics/relaxer.js';
import {
    DECORATIVE_RADIUS, decorativeKnot, DecorativeKnot, raiseDecorative, TURKS_HEAD_LIMITS,
} from '../src/core/knots/decorative.js';
import {findEntry} from '../src/core/knots/entries.js';
import {gcd} from '../src/core/knots/generators.js';
import {Knot} from '../src/core/knots/knot.js';
import {findCrossings, FRONT, simplestView} from '../src/core/topology/crossings.js';
import {jonesPolynomial} from '../src/core/topology/jones.js';
import {TubeMesh, VERTEX_FLOATS} from '../src/render/tube-mesh.js';
import {knownKnot, releaseOf} from '../src/ui/decorative-page.js';

/** Por DecorativeKnot: su símbolo en las tablas, y con cuántos cruces se lo dibuja. */
const KNOWN = {
    triquetra: ['3₁', 3], solomon: ['4²₁', 4], endless: ['7₄', 7], valknut: ['6³₂', 6], stafford: ['3₁', 3],
    savoy: ['4₁', 4], bowen: ['0₁', 4], 'turks-head': ['8₁₈', 8],
};
const jones = (knot, crossings) => JSON.stringify(jonesPolynomial(knot, crossings));

test('cada uno es el nudo que dice la página, y el simulador lo abre', () => {
    assert.deepEqual(Object.keys(KNOWN).sort(), Object.values(DecorativeKnot).sort());
    for (const [name, [symbol, crossings]] of Object.entries(KNOWN)) {
        const {id, drawing, shown} = decorativeKnot(name);
        assert.equal(drawing.crossings.length, crossings, name);
        assert.equal(knownKnot(drawing).symbol, symbol, name);
        assert.ok(findEntry(id), `${name}: se abre en el simulador`);
        assert.equal(shown < 1, ['stafford', 'savoy'].includes(name), `${name}: tiene puntas`);
    }
});

test('la cuerda gruesa no se toca en el dibujo, y pasa por los mismos cruces', () => {
    for (const name of Object.values(DecorativeKnot)) {
        const decorative = decorativeKnot(name), knot = raiseDecorative(decorative), relaxer = new Relaxer(knot);
        assert.equal(findCrossings(knot, FRONT).length, decorative.drawing.crossings.length, name);
        // Con el grosor de la página, las hebras que se cruzan quedan apoyadas
        const heights = knot.positions.filter((_, i) => i % 3 === 2);
        assert.ok(Math.max(...heights) - Math.min(...heights) > 2 * DECORATIVE_RADIUS, name);
        relaxer.step();
        assert.ok(relaxer.clearance > 0.9, `${name}: ${relaxer.clearance}`);
    }
});

for (const name of Object.values(DecorativeKnot)) {
    test(`${name}: al soltarlo sigue siendo el mismo`, () => {
        const knot = raiseDecorative(decorativeKnot(name)), before = jones(knot, findCrossings(knot, FRONT));
        const relaxer = new Relaxer(knot), {repulsion, strength} = releaseOf(name);
        Object.assign(relaxer, {repulsion, repulsionStrength: strength, diameter: 2 * DECORATIVE_RADIUS});
        for (let k = 0; k < 1500; k++) relaxer.step();
        const {crossings} = simplestView(knot);
        assert.equal(jones(knot, crossings), before);
        // El Bowen se abre: es un círculo
        assert.equal(crossings.length, name === DecorativeKnot.BOWEN ? 0 : KNOWN[name][1]);
    });
}

test('la cabeza de turco lleva tantas cuerdas como el divisor común de sus vueltas y sus picos', () => {
    const {leads: [fewest, most], bights: [low, high]} = TURKS_HEAD_LIMITS;
    for (let leads = fewest; leads <= most; leads++) {
        for (let bights = low; bights <= high; bights++) {
            const {id, drawing} = decorativeKnot(DecorativeKnot.TURKS_HEAD, {leads, bights}),
                name = `${leads}x${bights}`;
            assert.equal(drawing.curves.length, gcd(leads, bights), name);
            assert.equal(drawing.crossings.length, bights * (leads - 1), name);
            assert.ok(findEntry(id), name);
        }
    }
    const symbolOf = (leads, bights) => (
        knownKnot(decorativeKnot(DecorativeKnot.TURKS_HEAD, {leads, bights}).drawing)?.symbol);
    assert.deepEqual([symbolOf(2, 3), symbolOf(3, 3), symbolOf(3, 5)], ['3₁', '6³₂', '10₁₂₃']);
    assert.equal(symbolOf(5, 8), undefined);
});

test('el tubo con puntas termina donde se pide, redondeado', () => {
    const circle = Array.from({length: 60}, (_, k) => [Math.cos(Math.PI * k / 30), Math.sin(Math.PI * k / 30), 0]);
    const knot = Knot.fromCurves([circle], 60), mesh = new TubeMesh(knot), shown = 0.5, radius = 1;
    const spread = (point) => {
        // Hasta dónde llega el tubo cerca de ese punto
        let least = Infinity;
        for (let v = 0; v < mesh.vertices.length; v += VERTEX_FLOATS) {
            least = Math.min(least, Math.hypot(...point.map((c, i) => c - mesh.vertices[v + i])));
        }
        return least;
    };
    mesh.update(radius);
    const hidden = mesh.center(0, 45), end = mesh.center(0, 30), middle = mesh.center(0, 15);
    assert.ok(spread(hidden) < 1.1 * radius);
    mesh.update(radius, null, shown);
    assert.ok(spread(hidden) > 10, 'lo que sigue no se ve');
    assert.ok(spread(end) < 1e-3, 'la punta se cierra en un punto');
    assert.ok(Math.abs(spread(middle) - radius) < 0.1, 'en el medio no cambia');
    for (let v = 0; v < mesh.vertices.length; v += VERTEX_FLOATS) {
        assert.ok(Math.abs(Math.hypot(...mesh.vertices.subarray(v + 3, v + 6)) - 1) < 0.02, 'las normales miden 1');
    }
});
