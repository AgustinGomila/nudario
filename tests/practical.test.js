/** Los nudos prácticos: la fórmula de las vueltas, y lo que la página dice de cada uno. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildKnot} from '../src/core/knots/catalog.js';
import {findEntry} from '../src/core/knots/entries.js';
import {Knot} from '../src/core/knots/knot.js';
import {buildPractical, POST_RADIUS, PracticalKnot} from '../src/core/rope/practical-knots.js';
import {Rope} from '../src/core/rope/rope.js';
import {HAND, Outcome, Trial} from '../src/core/rope/trial.js';
import {simplestView} from '../src/core/topology/crossings.js';
import {jonesPolynomial} from '../src/core/topology/jones.js';
import {RopeMesh} from '../src/render/rope-mesh.js';
import {CLOSED} from '../src/ui/practical-page.js';

/** Los valores con que se abre la página. */
const START = Object.freeze({friction: 0.38, load: 20});
const GROUP = 70;
const {REEF, GRANNY, CLOVE, TURNS, NOOSE, OVERHAND, BOWLINE, EIGHT} = PracticalKnot;

/** Avanza de a cuadros, como la página. */
function advance(trial, frames) {
    for (let k = 0; k < frames; k++) trial.advance(GROUP);
}

/** Lo carga con la cola sostenida, la suelta, y devuelve la prueba terminada. */
function release(knot, options) {
    const trial = new Trial(knot, {...START, ...options});
    advance(trial, 150);
    const before = trial.outcome;
    trial.held = false;
    advance(trial, 480);
    return {trial, before, outcome: trial.outcome};
}

/** Lo que distingue a un nudo cerrado: los coeficientes de su polinomio de Jones, y desde qué potencia. */
function jones(knot) {
    const {coefficients, lowest} = jonesPolynomial(knot, simplestView(knot).crossings);
    return [coefficients.join(), lowest].join(' desde ');
}

test('rodear un poste multiplica la carga por e^μθ', () => {
    const friction = 0.3, speed = 0.2, back = 4;
    const {strands: [strand], loads, tails, post} = buildPractical(TURNS);
    const load = back * Math.exp(friction * 4 * Math.PI);
    // Con un poco menos que eso no se corre, y con un poco más sí
    const moved = [0.8, 1.25].map((share) => {
        const one = new Rope([strand], {post, friction}), pull = (k, way, force) => {
            one.pulls[k] = way.map((v) => v * force);
        };
        for (let k = 1; k <= 8000; k++) {
            pull(0, loads[0], share * load * Math.min(1, k / 4000));
            pull(1, tails[1], back);
            one.step();
        }
        const from = one.tip(0);
        for (let k = 0; k < 3000; k++) one.step();
        return Math.hypot(...one.tip(0).map((v, c) => v - from[c]));
    });
    assert.ok(moved[0] < speed && moved[1] > 1, moved.join());
});

for (const [knot, expected] of [
    [REEF, Outcome.HOLDS], [GRANNY, Outcome.LOOSE], [CLOVE, Outcome.HOLDS], [TURNS, Outcome.LOOSE],
    [NOOSE, Outcome.HOLDS], [OVERHAND, Outcome.TIED], [BOWLINE, Outcome.HOLDS], [EIGHT, Outcome.TIED],
]) {
    test(`con la cuerda del comienzo, ${knot}: ${expected}`, () => {
        const {trial, before, outcome} = release(knot);
        assert.equal(outcome, expected);
        if (!trial.isStopper) assert.equal(before, Outcome.HELD);
        assert.ok(trial.rope.positions.every(Number.isFinite));
        assert.ok(trial.rope.deepest < 0.05, `hebras metidas: ${trial.rope.deepest}`);
    });
}

test('el lazo corredizo corre al soltar la cola, y se cierra sobre el poste', () => {
    const {rope} = release(NOOSE).trial, {positions: p, count} = rope, held = new Trial(NOOSE, START);
    advance(held, 150);
    assert.ok(held.rope.tip(0)[0] - rope.tip(0)[0] > 15, 'corre');
    const beside = (r) => Array.from({length: count}, (_, i) => Math.hypot(r.positions[3 * i], r.positions[3 * i + 1]))
        .filter((distance) => distance < POST_RADIUS + 2).length;
    assert.ok(p.every(Number.isFinite) && beside(rope) > beside(held.rope), 'abraza más el poste');
});

test('con una cuerda resbalosa se sueltan todos los demás', () => {
    for (const knot of [REEF, CLOVE, TURNS]) assert.equal(release(knot, {friction: 0.1}).outcome, Outcome.LOOSE, knot);
    for (const knot of [OVERHAND, EIGHT]) assert.equal(release(knot, {friction: 0.06}).outcome, Outcome.OPENS, knot);
});

test('sin carga no pasa nada, y la mano nunca tira más que la carga', () => {
    const trial = new Trial(CLOVE, {...START, load: 0});
    advance(trial, 5);
    assert.equal(trial.outcome, Outcome.REST);
    trial.load = 2;
    advance(trial, 30);
    assert.ok(Math.hypot(...trial.rope.pulls[1]) <= 2 && HAND > 2);
});

test('el lazo del as de guía no corre', () => {
    const {rope} = release(BOWLINE).trial, held = new Trial(BOWLINE, START);
    advance(held, 150);
    assert.ok(Math.abs(held.rope.tip(0)[0] - rope.tip(0)[0]) < 3);
});

test('al unir las puntas quedan los nudos cerrados que dice la página', () => {
    for (const [id, closed] of Object.entries(CLOSED)) {
        const {strands: [a, b]} = buildPractical(id), side = 60;
        // En las uniones, la punta cargada de una con la cargada de la otra, y la cola con la cola
        const points = b ? [...a, [-side, side, 0], [side, side, 0], ...b.toReversed(), [side, -side, 0],
            [-side, -side, 0]] : [...a, [side, side, 0], [-side, side, 0]];
        const knot = Knot.fromCurves([points], 500), expected = buildKnot(findEntry(closed));
        assert.ok([expected, expected.mirrored()].map(jones).includes(jones(knot)), id);
    }
});

test('el as de guía está bien atado: unido por arriba o por abajo, da 6₃ u 8₂₀', () => {
    const {strands: [strand]} = buildPractical(BOWLINE), [x, y] = strand.at(-1), far = strand[0][0] - 15;
    for (const [z, closed] of [[40, 'nudo-6-3'], [-40, 'nudo-8-20']]) {
        const knot = Knot.fromCurves([[...strand, [x, y, z], [far, 0, z]]], 600);
        const expected = buildKnot(findEntry(closed));
        assert.ok([expected, expected.mirrored()].map(jones).includes(jones(knot)), closed);
    }
});

/** Cada lado de la malla, una vez en cada sentido. */
function assertClosed(mesh) {
    const edges = new Map();
    assert.ok(mesh.vertices.every(Number.isFinite));
    for (let k = 0; k < mesh.indices.length; k += 3) {
        const [a, b, c] = mesh.indices.subarray(k, k + 3);
        for (const side of [[a, b], [b, c], [c, a]].map(String)) edges.set(side, (edges.get(side) ?? 0) + 1);
    }
    for (const count of edges.values()) assert.equal(count, 1, 'cada lado, una vez en cada sentido');
}

test('el poste del Prusik y sus trabas también son mallas cerradas', () => {
    const {strands, post, bars} = buildPractical(PracticalKnot.PRUSIK);
    const mesh = new RopeMesh(new Rope(strands, {post, bars}), post, [0, 0, 0]);
    mesh.update(1);
    assertClosed(mesh);
});

test('la malla es cerrada, y del grosor de la cuerda', () => {
    const {strands, post, twists} = buildPractical(CLOVE), rope = new Rope(strands, {post, twists});
    const mesh = new RopeMesh(rope, post, [0, 0, 0]);
    mesh.update(1);
    assertClosed(mesh);
    // El eje del poste es el vertical de la pantalla
    const last = mesh.vertices.subarray(-9);
    assert.ok(Math.hypot(last[0], last[2]) <= POST_RADIUS + 1e-6);
});
