/**
 * monkey-fist.js — El puño de mono: tres rollos de cuerda, cada uno alrededor de otro, en las tres direcciones.
 *
 * Con una sola vuelta por rollo, y cada una cerrada, serían los anillos borromeos: el primero rodea al tercero, el
 * segundo al primero, y el tercero al segundo.
 */

/** Medidas en lados, para una cuerda de radio 1. Entre dos vueltas del mismo rollo, y entre un rollo y el que rodea. */
const SPACING = 2.35, LAYER = 2.65;
/** Vueltas de cada rollo. */
const TURNS = 3;
/** Puntos por vuelta. */
const DETAIL = 20;
/** Qué tan cuadrada es cada vuelta: 2 es una elipse. */
const SQUARENESS = 3.2;
/** Hasta dónde llegan las puntas, desde el centro, y por dónde se las une. */
const ENDS = 15, OUTSIDE = 17;

/** @typedef {import('../geometry/curves.js').Point} Point */

/** @returns {{points: Point[], outside: Point[]}} de punta a punta, y el camino que las une por afuera */
export function monkeyFist() {
    // Cada rollo termina un cuarto de vuelta corrido, donde empieza el que sigue
    const laps = TURNS - 1 / 4, lastLaps = TURNS + 1 / 4, half = laps * SPACING / 2, lastHalf = lastLaps * SPACING / 2;
    const short = lastHalf + LAYER, long = short + LAYER;
    const coil = (turns, sense, from, place) => {
        const count = Math.round(turns * DETAIL);
        return Array.from({length: count + 1}, (_, k) => {
            const angle = sense * 2 * Math.PI * turns * k / count, cos = Math.cos(angle), sin = Math.sin(angle);
            const reach = (Math.abs(cos) ** SQUARENESS + Math.abs(sin) ** SQUARENESS) ** (-1 / SQUARENESS);
            return place(long * reach * cos, short * reach * sin, from * (1 - 2 * k / count));
        });
    };
    return {
        points: [
            [long, ENDS, -half],
            ...coil(laps, -1, -half, (a, b, lane) => [a, b, lane]),
            ...coil(laps, -1, half, (a, b, lane) => [lane, a, b]),
            ...coil(lastLaps, 1, lastHalf, (a, b, lane) => [b, lane, a]),
            [short, -lastHalf, -ENDS],
        ],
        outside: [[OUTSIDE, -lastHalf, -OUTSIDE], [OUTSIDE + LAYER, 0, -OUTSIDE], [OUTSIDE, OUTSIDE, -OUTSIDE / 2]],
    };
}
