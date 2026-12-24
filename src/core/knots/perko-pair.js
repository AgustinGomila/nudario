/**
 * perko-pair.js — El par de Perko: dos diagramas del mismo nudo que las tablas tuvieron por distintos, y cómo se pasa
 * de uno al otro.
 *
 * El recorrido no está escrito, se calcula: se relajan los dos por separado, que no corta la cuerda, hasta que tienen
 * casi la misma forma. Se va de uno a esa forma, y de ahí al otro por su relajación al revés. Mientras tanto se gira,
 * para terminar mirándolo de donde se dibuja el segundo. El tramo del medio, de una forma a la otra, es en línea recta:
 * como ahí nada las frena, se separan las hebras que quedan muy juntas. Que no se toquen en ningún momento lo comprueba
 * tests/perko-pair.test.js.
 */

import {rotateVectors} from '../geometry/rotation.js';
import {segmentDistance} from '../geometry/segments.js';
import {reindex, superpose} from '../geometry/superpose.js';
import {cross} from '../geometry/vectors.js';
import {Relaxer} from '../dynamics/relaxer.js';
import {findCrossings, FRONT, signedCrossings} from '../topology/crossings.js';
import {ReidemeisterTracker} from '../topology/reidemeister.js';
import {codedDrawing} from './diagram-code.js';
import {liftDrawing} from './drawing.js';
import {Knot} from './knot.js';

/**
 * Los dos, con el número que tenían en las tablas de Rolfsen: hoy 10₁₆₂ es otro. `steps`: cuánto se relaja cada uno.
 * Con estas cantidades, y estos vértices, el recorrido es de los más cortos: 15 movimientos, y hasta 12 cruces.
 */
export const PERKO_PAIR = Object.freeze({
    from: Object.freeze({symbol: '10₁₆₂', notation: '21:-20:-20', code: 'BFhJiADceG', steps: 400}),
    to: Object.freeze({symbol: '10₁₆₁', notation: '3:-20:-20', code: 'cHFgiBjAde', steps: 1000}),
});
const VERTICES = 84;
/** Pasos de relajación entre dos momentos guardados, y entre dos pausas del cálculo. */
const STEPS_PER_KEY = 4, STEPS_PER_PAUSE = 40;
/** Partes en que se divide el giro, que acompaña a la relajación del primero. */
const TILTING_KEYS = 60;
/** Partes del tramo recto entre las dos formas. */
const MIDDLE_KEYS = 60;
/** Distancia entre hebras, en lados, que se cuida en ese tramo: más que el ancho con que se las dibuja. */
const APART = 0.95;
/** Vueltas para separarlas: al correr una se puede acercar a otra. */
const SEPARATING_ROUNDS = 12;
/** Cuánto se parece, en cada vuelta, lo que se corre un vértice a lo que se corren sus vecinos: 0..1. */
const SHARED = 0.5;
/** Lados de distancia sobre la cuerda desde los que se los separa: los más cercanos son la misma hebra. */
const SEPARATING_GAP = 3;
/** Momentos del recorrido, separados por el mismo movimiento de la cuerda. */
export const FRAME_COUNT = 400;

/**
 * Un momento del recorrido.
 * @typedef {Object} PerkoFrame
 * @property {Knot} knot
 * @property {number} crossings — cuántos se ven
 * @property {number} sum — la de sus signos
 * @property {import('../topology/reidemeister.js').Move[]} moves — los que hubo desde el momento anterior
 */

/** El nudo de un diagrama, sin relajar. @param {string} code */
export function perkoKnot(code) {
    return Knot.fromCurves(liftDrawing(codedDrawing(code), VERTICES), VERTICES);
}

/**
 * El recorrido del primero al segundo. Tarda: hace una pausa cada tanto, para repartirlo entre varios cuadros.
 * @returns {Generator<void, PerkoFrame[], void>}
 */
export function* perkoPath() {
    const start = yield* relaxation(PERKO_PAIR.from), end = yield* relaxation(PERKO_PAIR.to);
    const {step, shift, axis, angle} = superpose(start.at(-1), end.at(-1));
    // El giro se separa en dos: uno en el plano del dibujo, que se hace de entrada, y lo que después hay que inclinarlo
    const tilt = tiltOf(axis, angle);
    const aligned = evenly(start, TILTING_KEYS).map((positions) => (
        rotated(rotated(reindex(positions, step, shift), axis, angle), tilt.axis, -tilt.angle)));
    const tilted = aligned.map((positions, k) => rotated(positions, tilt.axis, tilt.angle * k / (aligned.length - 1)));
    const middle = [];
    for (const positions of evenly([tilted.at(-1), end.at(-1)], MIDDLE_KEYS).slice(1, -1)) {
        middle.push(separated(positions));
        yield;
    }
    const keys = [...tilted, ...middle, ...end.toReversed()];
    yield;
    const frames = [], tracker = new ReidemeisterTracker(FRONT), {components} = perkoKnot(PERKO_PAIR.to.code);
    const moving = new Knot(keys[0].slice(), components);
    for (const positions of evenly(keys, FRAME_COUNT)) {
        moving.positions.set(positions);
        const moves = tracker.update(moving), knot = new Knot(positions, components);
        const crossings = findCrossings(knot, FRONT);
        frames.push({knot, moves, crossings: crossings.length, sum: signedCrossings(crossings, 1).sum});
        yield;
    }
    return frames;
}

/**
 * @param {{code: string, steps: number}} diagram
 * @returns {Generator<void, Float64Array[], void>} las posiciones, desde el diagrama hasta el final
 */
function* relaxation({code, steps}) {
    const knot = perkoKnot(code), relaxer = new Relaxer(knot), keys = [knot.positions.slice()];
    // El recorrido, con sus pocos movimientos, se eligió con la cuerda elástica
    relaxer.maxEdge = Infinity;
    for (let k = 1; k <= steps; k++) {
        relaxer.step();
        if (k % STEPS_PER_KEY === 0) {
            knot.center();
            keys.push(knot.positions.slice());
        }
        if (k % STEPS_PER_PAUSE === 0) yield;
    }
    return keys;
}

/**
 * La misma cuerda, con las hebras a unos APART. Cada par se empuja por sus puntos más cercanos, sin cambiar de lado, y
 * lo que se corre cada vértice se reparte con sus vecinos, para que la cuerda se curve en vez de quebrarse.
 * @param {Float64Array} positions — de una sola cuerda
 * @returns {Float64Array}
 */
function separated(positions) {
    const p = positions.slice(), count = p.length / 3, contact = new Float64Array(5);
    for (let round = 0; round < SEPARATING_ROUNDS; round++) {
        const moved = p.map((v, i) => v - positions[i]), length = p.length;
        for (let i = 0; i < length; i++) {
            const beside = (moved[(i + 3) % length] + moved[(i + length - 3) % length]) / 2;
            p[i] += SHARED * (beside - moved[i]);
        }
        for (let a = 0; a < count; a++) {
            for (let b = a + SEPARATING_GAP; b < Math.min(count, a + count - SEPARATING_GAP + 1); b++) {
                const [a2, b2] = [(a + 1) % count, (b + 1) % count], d = segmentDistance(p, a, a2, b, b2, contact);
                if (d >= APART) continue;
                const [s, t] = contact, push = (APART - d) / (2 * d);
                for (let c = 0; c < 3; c++) {
                    const move = push * contact[2 + c];
                    p[3 * a + c] += (1 - s) * move;
                    p[3 * a2 + c] += s * move;
                    p[3 * b + c] -= (1 - t) * move;
                    p[3 * b2 + c] -= t * move;
                }
            }
        }
    }
    return p;
}

/**
 * El giro con eje en el plano del dibujo que apunta el frente al mismo lugar que otro giro.
 * @param {number[]} axis — unitario
 * @param {number} angle — radianes
 */
function tiltOf(axis, angle) {
    const front = [...rotated(Float64Array.from(FRONT), axis, angle)], normal = cross(FRONT, front);
    const sine = Math.hypot(...normal);
    return {axis: normal.map((v) => v / sine), angle: Math.atan2(sine, front[2])};
}

/**
 * @param {Float64Array} positions
 * @param {number[]} axis — unitario
 * @param {number} angle — radianes
 */
function rotated(positions, axis, angle) {
    const copy = positions.slice();
    rotateVectors(copy, axis, angle);
    return copy;
}

/**
 * Reparte un recorrido en momentos entre los que la cuerda se mueve lo mismo: al relajarse, arranca rápido y termina
 * lento.
 * @param {Float64Array[]} keys
 * @param {number} count
 * @returns {Float64Array[]} el primero y el último son los de `keys`
 */
function evenly(keys, count) {
    const reached = [0];
    for (let k = 1; k < keys.length; k++) reached.push(reached[k - 1] + largestMove(keys[k - 1], keys[k]));
    let key = 0;
    return Array.from({length: count}, (_, i) => {
        const at = reached.at(-1) * i / (count - 1);
        while (key < keys.length - 2 && reached[key + 1] < at) key++;
        const t = Math.min(1, (at - reached[key]) / (reached[key + 1] - reached[key]));
        return keys[key].map((v, c) => v + t * (keys[key + 1][c] - v));
    });
}

/**
 * Lo que se corre el vértice que más se mueve.
 * @param {Float64Array} from
 * @param {Float64Array} to
 */
function largestMove(from, to) {
    let most = 0;
    for (let i = 0; i < from.length; i += 3) {
        most = Math.max(most, Math.hypot(to[i] - from[i], to[i + 1] - from[i + 1], to[i + 2] - from[i + 2]));
    }
    return most;
}
