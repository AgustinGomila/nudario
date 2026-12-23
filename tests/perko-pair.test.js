/** El par de Perko: los dos diagramas son los de las tablas, y el recorrido de uno al otro no corta la cuerda. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {segmentDistance} from '../src/core/geometry/segments.js';
import {reindex, superpose} from '../src/core/geometry/superpose.js';
import {rotateVectors} from '../src/core/geometry/rotation.js';
import {buildKnot} from '../src/core/knots/catalog.js';
import {codedTopology} from '../src/core/knots/diagram-code.js';
import {ENCYCLOPEDIA} from '../src/core/knots/encyclopedia.js';
import {FRAME_COUNT, PERKO_PAIR, perkoKnot, perkoPath} from '../src/core/knots/perko-pair.js';
import {normalize} from '../src/core/topology/alexander.js';
import {invariantsOf} from '../src/core/topology/invariants.js';
import {jonesPolynomial} from '../src/core/topology/jones.js';
import {MoveType} from '../src/core/topology/reidemeister.js';

const path = perkoPath();
let step = path.next();
while (!step.done) step = path.next();
const frames = step.value;
/** Ancho de la cuerda en el dibujo de la página, en lados (ui/perko-bench.js). */
const DRAWN_WIDTH = 0.6;

const jonesOf = (code) => jonesPolynomial(codedTopology(code), codedTopology(code).crossings);
const entryOf = (symbol) => ENCYCLOPEDIA.find((entry) => entry.symbol === symbol);
/** La menor distancia entre dos lados que están al menos a `gap` lados sobre la cuerda. */
const clearance = ({positions, vertexCount: n}, gap = 2) => {
    let least = Infinity;
    for (let a = 0; a < n; a++) {
        for (let b = a + gap; b < n; b++) {
            if (a + n - b >= gap) least = Math.min(least, segmentDistance(positions, a, a + 1, b, (b + 1) % n));
        }
    }
    return least;
};

test('los dos tienen diez cruces y los polinomios del 10₁₆₁, que no son los del 10₁₆₂ de hoy', () => {
    const [today, other] = ['10₁₆₁', '10₁₆₂'].map(entryOf).map((entry) => invariantsOf(buildKnot(entry), entry));
    for (const {code} of Object.values(PERKO_PAIR)) {
        const ours = invariantsOf(perkoKnot(code), entryOf('10₁₆₁'));
        assert.equal(code.length, 10);
        assert.deepEqual(normalize(ours.alexander), normalize(today.alexander));
        assert.notDeepEqual(normalize(ours.alexander), normalize(other.alexander));
    }
    assert.deepEqual(jonesOf(PERKO_PAIR.from.code), jonesOf(PERKO_PAIR.to.code));
});

test('los signos suman 10 y 8', () => {
    const sums = Object.values(PERKO_PAIR).map(({code}) => (
        codedTopology(code).crossings.reduce((sum, {sign}) => sum + sign, 0)));
    assert.deepEqual(sums, [10, 8]);
});

test('empieza en un diagrama y termina justo en el otro', () => {
    assert.equal(frames.length, FRAME_COUNT);
    assert.deepEqual([frames[0], frames.at(-1)].map(({crossings, sum}) => [crossings, sum]), [[10, 10], [10, 8]]);
    const target = perkoKnot(PERKO_PAIR.to.code).positions;
    assert.ok(frames.at(-1).knot.positions.every((v, i) => Math.abs(v - target[i]) < 1e-9));
    // El del comienzo es el diagrama, girado en su plano: ningún vértice cambia de altura
    const start = perkoKnot(PERKO_PAIR.from.code).positions, {positions} = frames[0].knot;
    const turn = superpose(positions, start);
    assert.ok(turn.distance < 1e-3 && Math.abs(turn.axis[2]) > 1 - 1e-4);
});

test('en ningún momento se toca la cuerda', () => {
    for (let k = 1; k < frames.length; k++) {
        const [before, after] = [frames[k - 1].knot, frames[k].knot];
        let most = 0;
        for (let i = 0; i < before.positions.length; i += 3) {
            const moved = [0, 1, 2].map((c) => after.positions[i + c] - before.positions[i + c]);
            most = Math.max(most, Math.hypot(...moved));
        }
        // Dos lados que se mueven menos que la mitad de lo que los separa no llegan a tocarse
        assert.ok(2 * most < clearance(before), `${k}: ${most} de ${clearance(before)}`);
    }
});

test('las hebras no se acercan más que el ancho con que se las dibuja', () => {
    // Si no, se ve cómo una atraviesa a la otra
    frames.forEach(({knot}, k) => assert.ok(clearance(knot, 3) > DRAWN_WIDTH, `${k}: ${clearance(knot, 3)}`));
});

test('cada cambio del dibujo es un movimiento de Reidemeister, con dos rulos, los menos posibles', () => {
    const moves = frames.flatMap((frame) => frame.moves);
    assert.ok(moves.every(({type}) => type !== null));
    assert.equal(moves.filter(({type}) => type === MoveType.LOOP).length, 2);
    assert.ok(moves.length <= 20 && Math.max(...frames.map(({crossings}) => crossings)) <= 12);
});

test('superponer encuentra el giro y el comienzo', () => {
    const knot = perkoKnot(PERKO_PAIR.to.code), axis = [2 / 3, -1 / 3, 2 / 3];
    for (const [direction, shift] of [[1, 17], [-1, 40]]) {
        const moved = reindex(knot.positions, direction, shift);
        rotateVectors(moved, axis, 1.9);
        const found = superpose(knot.positions, moved), copy = reindex(knot.positions, found.step, found.shift);
        rotateVectors(copy, found.axis, found.angle);
        assert.ok(found.distance < 1e-3 && copy.every((v, i) => Math.abs(v - moved[i]) < 1e-2), String(direction));
    }
});
