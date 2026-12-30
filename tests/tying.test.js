/** Atar paso a paso: la cuerda no se atraviesa, termina donde empieza la prueba, y cada paso hace lo que dice. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildPractical, PracticalKnot} from '../src/core/rope/practical-knots.js';
import {Trial} from '../src/core/rope/trial.js';
import {STOPS, Tying} from '../src/core/rope/tying.js';
import {TRANSLATIONS} from '../src/ui/strings.js';

/** Lo que avanza la punta entre dos posiciones que se miran, en lados. */
const STRIDE = 0.4;
/** Cruces de la cuerda, vista desde arriba, al terminar cada paso. */
const CROSSINGS = {
    [PracticalKnot.REEF]: [0, 3, 6, 6], [PracticalKnot.GRANNY]: [0, 3, 6, 6], [PracticalKnot.OVERHAND]: [0, 1, 2, 3],
    [PracticalKnot.THIEF]: [0, 0, 3, 6], [PracticalKnot.SHEET]: [0, 0, 2, 6, 7], [PracticalKnot.EIGHT]: [0, 1, 1, 2, 4],
    [PracticalKnot.FISHERMAN]: [0, 8, 13, 26], [PracticalKnot.GRIEF]: [0, 0, 3, 6],
    [PracticalKnot.ZEPPELIN]: [0, 1, 8, 10, 12], [PracticalKnot.CARRICK]: [0, 1, 5, 8],
    [PracticalKnot.BUTTERFLY]: [0, 2, 7, 12],
    [PracticalKnot.BOWLINE]: [0, 1, 1, 3, 4, 7],
};
/** Vueltas al poste al terminar cada paso. */
const TURNS = {
    [PracticalKnot.CONSTRICTOR]: [0, 1, 1.5, 2, 2.75],
    [PracticalKnot.CLOVE]: [0, 1, 1.5, 2, 2.5], [PracticalKnot.TURNS]: [0, 1, 2, 2.4],
    // La segunda, al revés, deshace la primera; y en el Klemheist, la vuelta hacia abajo
    [PracticalKnot.COW]: [0, 1, 1.25, 0.25, 0], [PracticalKnot.KLEMHEIST]: [0.2, 1.8, 2, 0.4, 0],
    // Sus hebras van una sobre la otra: desde arriba no se pueden contar los cruces
    [PracticalKnot.EIGHT_LOOP]: [0, 0, 0.9, 1.1, 1],
    [PracticalKnot.HALF_HITCHES]: [0, 1.6, 1.9, 2, 1.9], [PracticalKnot.TAUT_LINE]: [0, 1, 1, 1, 1],
};

/** Lleva el nudo hasta el final de un paso, y avisa cada posición del camino. */
function follow(tying, step, onMove = () => {
}) {
    tying.goTo(step);
    while (tying.isMoving) {
        // La velocidad mayor es 18: así no se avanza más que STRIDE
        tying.advance(STRIDE / 18);
        onMove();
    }
}

/** Los lados de una cuerda, sin el que uniría una cuerda con la siguiente. */
const edgesOf = ({count, isLast}) => Array.from({length: count - 1}, (_, i) => i).filter((i) => !isLast[i]);

/**
 * La menor distancia entre dos hebras que no son de la misma vuelta. Con los puntos medios alcanza: miden 1. Por eso
 * también se pueden saltear los lados que siguen a uno lejano: de a uno se acercan a lo sumo 1.
 */
function closest(rope) {
    const {positions: p, strandOf} = rope, edges = edgesOf(rope);
    const middles = edges.map((i) => [0, 1, 2].map((c) => (p[3 * i + c] + p[3 * i + 3 + c]) / 2));
    let least = Infinity;
    for (let a = 0; a < edges.length; a++) {
        const [x, y, z] = middles[a], strand = strandOf[edges[a]];
        for (let b = a + 1; b < edges.length;) {
            const other = strandOf[edges[b]];
            if (strand === other && b - a < 5) {
                b++;
                continue;
            }
            const distance = Math.hypot(x - middles[b][0], y - middles[b][1], z - middles[b][2]);
            least = Math.min(least, distance);
            // Con algo de margen, por el redondeo. La otra cuerda empieza en cualquier lado: ahí no se saltea
            const next = b + Math.max(1, Math.floor(distance - least - 0.01));
            while (b < next && b < edges.length && strandOf[edges[b]] === other) b++;
        }
    }
    return least;
}

/** Cuántas veces se cruza vista desde arriba. */
function crossingsOf(rope) {
    const {positions: p} = rope, edges = edgesOf(rope);
    let count = 0;
    edges.forEach((i, k) => {
        const ux = p[3 * i + 3] - p[3 * i], uy = p[3 * i + 4] - p[3 * i + 1];
        for (const j of edges.slice(k + 2)) {
            const vx = p[3 * j + 3] - p[3 * j], vy = p[3 * j + 4] - p[3 * j + 1], det = ux * vy - uy * vx;
            const wx = p[3 * j] - p[3 * i], wy = p[3 * j + 1] - p[3 * i + 1];
            const s = (wx * vy - wy * vx) / det, t = (wx * uy - wy * ux) / det;
            if (det !== 0 && s >= 0 && s < 1 && t >= 0 && t < 1) count++;
        }
    });
    return count;
}

/** Las vueltas que da alrededor del poste. */
function turnsOf({positions: p, count}) {
    let angle = 0;
    for (let i = 0; i + 1 < count; i++) {
        const [x, y, u, v] = [p[3 * i], p[3 * i + 1], p[3 * i + 3], p[3 * i + 4]];
        angle += Math.atan2(x * v - y * u, x * u + y * v);
    }
    return Math.abs(angle) / (2 * Math.PI);
}

for (const knot of Object.values(PracticalKnot)) {
    test(`${knot}: la punta no atraviesa nada, y termina donde empieza la prueba`, () => {
        const tying = new Tying(knot), {rope, post} = tying;
        const finished = closest(new Trial(knot, {friction: 0, load: 0}).rope);
        for (let step = 1; step < tying.stepCount; step++) {
            follow(tying, step, () => {
                // Más que lo que se mueve de una vez: entre dos posiciones tampoco pudo pasar de largo
                assert.ok(closest(rope) > Math.max(1, 0.85 * finished), `paso ${step + 1}: ${closest(rope)}`);
                for (let i = 0; i < rope.count; i++) {
                    assert.ok(Math.hypot(rope.positions[3 * i], rope.positions[3 * i + 1]) >= post, 'fuera del poste');
                }
            });
        }
        assert.ok(tying.isLast);
        const start = new Trial(knot, {friction: 0, load: 0}).rope;
        rope.positions.forEach((v, a) => assert.ok(Math.abs(v - start.positions[a]) < 1e-9));
        assert.deepEqual(rope.marks, start.marks);
    });
}

test('cada paso tiene su texto, y avanza', () => {
    assert.deepEqual(Object.keys(STOPS).sort(), Object.values(PracticalKnot).sort());
    for (const [knot, stops] of Object.entries(STOPS)) {
        for (const {practical} of Object.values(TRANSLATIONS)) {
            assert.equal(practical.knots[knot].steps.length, stops.length, knot);
        }
        // Ninguna cuerda retrocede, y en cada paso avanza alguna
        const {strands} = buildPractical(knot), ends = strands.map(({length}) => length - 1);
        const places = stops.map((stop) => ends.map((end, k) => Math.min(end, Array.isArray(stop) ? stop[k] : stop)));
        places.slice(1).forEach((place, step) => {
            assert.ok(place.every((stop, k) => stop >= places[step][k]), knot);
            assert.ok(place.some((stop, k) => stop > places[step][k]), knot);
        });
    }
});

test('al terminar cada paso están los cruces y las vueltas que cuenta su texto', () => {
    const seen = (knot, measure) => {
        const tying = new Tying(knot);
        return STOPS[knot].map((_, step) => {
            tying.goTo(step);
            tying.finishStep();
            return measure(tying.rope);
        });
    };
    for (const [knot, expected] of Object.entries(CROSSINGS)) assert.deepEqual(seen(knot, crossingsOf), expected, knot);
    for (const [knot, expected] of Object.entries(TURNS)) {
        seen(knot, turnsOf).forEach((turns, step) => {
            assert.ok(Math.abs(turns - expected[step]) < 0.3, `${knot}, paso ${step + 1}: ${turns}`);
        });
    }
});

test('se puede volver atrás, y no se pasa de los extremos', () => {
    const tying = new Tying(PracticalKnot.BOWLINE), before = [...tying.rope.positions];
    tying.goTo(-1);
    assert.equal(tying.step, 0);
    follow(tying, 3);
    follow(tying, 0);
    tying.rope.positions.forEach((v, a) => assert.ok(Math.abs(v - before[a]) < 1e-9));
    tying.goTo(99);
    assert.ok(tying.isLast && tying.isMoving);
});
