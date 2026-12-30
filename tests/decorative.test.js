/** Los nudos decorativos: que cada adorno sea el nudo que dice la página, y que al soltarlo siga siéndolo. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Relaxer} from '../src/core/dynamics/relaxer.js';
import {
    DECORATIVE_RADIUS, decorativeKnot, DecorativeKnot, raiseDecorative, TURKS_HEAD_LIMITS,
} from '../src/core/knots/decorative.js';
import {buildKnot} from '../src/core/knots/catalog.js';
import {chineseWeave} from '../src/core/knots/chinese-weave.js';
import {ENCYCLOPEDIA} from '../src/core/knots/encyclopedia.js';
import {findEntry} from '../src/core/knots/entries.js';
import {gcd} from '../src/core/knots/generators.js';
import {identify} from '../src/core/knots/identify.js';
import {Knot} from '../src/core/knots/knot.js';
import {redraw} from '../src/core/knots/redraw.js';
import {alexanderPolynomial} from '../src/core/topology/alexander.js';
import {findCrossings, FRONT, simplestView} from '../src/core/topology/crossings.js';
import {jonesPolynomial} from '../src/core/topology/jones.js';
import {TubeMesh, VERTEX_FLOATS} from '../src/render/tube-mesh.js';
import {knownKnot, releaseOf} from '../src/ui/decorative-page.js';

/** Por DecorativeKnot: su símbolo en las tablas, y con cuántos cruces se lo dibuja. */
const KNOWN = {
    triquetra: ['3₁', 3], solomon: ['4²₁', 4], endless: ['7₄', 7], valknut: ['6³₂', 6], stafford: ['3₁', 3],
    savoy: ['4₁', 4], bowen: ['0₁', 4], 'turks-head': ['8₁₈', 8], 'true-lovers': ['8₁₉', 8],
};
/** Los que se arman en el espacio, y si se los puede abrir en el simulador. */
const WOVEN = {cloverleaf: true, 'pan-chang': false, 'monkeys-fist': false};
const ENDED = ['stafford', 'savoy', 'true-lovers', ...Object.keys(WOVEN)];
const jones = (knot, crossings) => JSON.stringify(jonesPolynomial(knot, crossings));

test('cada uno es el nudo que dice la página, y el simulador lo abre', () => {
    assert.deepEqual([...Object.keys(KNOWN), ...Object.keys(WOVEN)].sort(), Object.values(DecorativeKnot).sort());
    for (const [name, [symbol, crossings]] of Object.entries(KNOWN)) {
        const {id, drawing, shown} = decorativeKnot(name);
        assert.equal(drawing.crossings.length, crossings, name);
        assert.equal(knownKnot(drawing).symbol, symbol, name);
        assert.ok(findEntry(id), `${name}: se abre en el simulador`);
        assert.equal(shown < 1, ENDED.includes(name), `${name}: tiene puntas`);
    }
});

test('la cuerda gruesa no se toca en el dibujo, y pasa por los mismos cruces', () => {
    for (const name of Object.values(DecorativeKnot)) {
        const decorative = decorativeKnot(name), knot = raiseDecorative(decorative), relaxer = new Relaxer(knot);
        const {drawing} = decorative;
        if (drawing) assert.equal(findCrossings(knot, FRONT).length, drawing.crossings.length, name);
        // Con el grosor de la página, las hebras que se cruzan quedan apoyadas
        const heights = knot.positions.filter((_, i) => i % 3 === 2);
        assert.ok(Math.max(...heights) - Math.min(...heights) > 2 * DECORATIVE_RADIUS, name);
        relaxer.step();
        assert.ok(relaxer.clearance > 0.9, `${name}: ${relaxer.clearance}`);
    }
});

for (const name of Object.keys(KNOWN)) {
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

for (const [name, opens] of Object.entries(WOVEN)) {
    test(`${name}: es un nudo que no está en las tablas, y al soltarlo no cambia`, () => {
        const decorative = decorativeKnot(name), knot = raiseDecorative(decorative), before = alexanderPolynomial(knot);
        assert.equal(decorative.drawing, null);
        assert.ok(before.length > 1, 'no es un círculo');
        // En la enciclopedia están todos los de hasta diez cruces, y en la tabla de identify(), también sus sumas
        for (const entry of ENCYCLOPEDIA.filter(({components}) => components === 1)) {
            assert.notDeepEqual(alexanderPolynomial(buildKnot(entry)), before, entry.symbol);
        }
        assert.equal(!!redraw(knot), opens);
        if (opens) assert.deepEqual(identify(1, simplestView(knot).crossings).map(({entries}) => entries), [[]]);
        const relaxer = new Relaxer(knot);
        relaxer.diameter = 2 * DECORATIVE_RADIUS;
        for (let k = 0; k < 800; k++) relaxer.step();
        assert.deepEqual(alexanderPolynomial(knot), before);
    });
}

test('cada línea de un nudo chino encierra a una de cada dos que cruza, y pasa por adentro de la otra', () => {
    // Lo que dicen los pasos publicados del Pan Chang: a la ida, abajo de 1, arriba de 3, abajo de 1 y arriba de 3; a
    // la vuelta, abajo de 2, arriba de 1, abajo de 3, arriba de 1 y abajo de 1
    const rope = Knot.fromCurves([chineseWeave(4, 2.1)], 1000), p = rope.positions;
    /** Si ahí la cuerda va más parada que acostada. */
    const isUpright = (at) => {
        const [i, j] = [3 * Math.floor(at), 3 * rope.next[Math.floor(at)]];
        return Math.abs(p[j + 1] - p[i + 1]) > Math.abs(p[j] - p[i]);
    };
    // Los cruces de la trama: de frente, la ida y la vuelta de una misma línea se tapan
    const woven = findCrossings(rope, FRONT).filter(({over, under}) => isUpright(over) !== isUpright(under));
    const passes = woven.flatMap(({over, under}) => [[over, 'O'], [under, 'U']])
        .sort(([a], [b]) => a - b).map(([, pass]) => pass).join('');
    // Esas dos también caen en el mismo punto de la que cruzan: entre ellas, el orden no se sabe
    const inPairs = (line) => line.match(/../g).map((pair) => (pair === 'OU' ? 'UO' : pair)).join('');
    assert.equal(inPairs(passes), inPairs('UOOOUOOOUUOUUUOU').repeat(8));
});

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
