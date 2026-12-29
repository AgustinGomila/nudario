/** Las cuerdas dibujadas en el plano: el corte de la de abajo sigue a la de arriba. */

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {celticDrawing, Layout, plainPattern} from '../src/core/knots/celtic.js';
import {strandOutlines} from '../src/ui/strand-paths.js';

const ROPE = 10, CUT = 0.85;

/** Dos cuadrados grandes que se cruzan con un ángulo; interesa el cruce del centro. @param {number} angle */
function crossingLines(angle) {
    const far = 1000, [c, s] = [Math.cos(angle), Math.sin(angle)];
    const over = [[-far, 0], [far, 0], [far, -far], [-far, -far]];
    const under = [[-far * c, -far * s], [far * c, far * s], [far * c, 9 * far], [-far * c, 9 * far]];
    return {
        curves: [over, under], smooth: [over, under],
        crossings: [{first: {curve: 0, at: 0.5}, second: {curve: 1, at: 0.5}, firstOver: true, point: [0, 0], turn: 1}],
    };
}

test('El corte es paralelo a la cuerda de arriba, con cualquier ángulo', () => {
    for (const degrees of [90, 60, 40, 140]) {
        const outlines = strandOutlines(crossingLines(degrees * Math.PI / 180), ROPE, () => CUT);
        const {points} = outlines.find(({curve}) => curve === 1), half = points.length / 2;
        // Las dos puntas del comienzo y las dos del final
        for (const [i, side] of [[0, 1], [-1, 1], [half - 1, -1], [half, -1]]) {
            assert.ok(Math.abs(points.at(i)[1] - side * CUT * ROPE) < 0.01, `${degrees}°: ${points.at(i)}`);
        }
    }
});

test('Sin corte, los tramos se tocan', () => {
    const outlines = strandOutlines(crossingLines(1), ROPE, () => 0);
    const {points} = outlines.find(({curve}) => curve === 1), half = points.length / 2;
    assert.ok(Math.hypot(...[0, 1].map((c) => points[0][c] - points[half - 1][c])) < 1e-6);
});

test('Una trama tiene un tramo por cruce', () => {
    const drawing = celticDrawing(plainPattern(Layout.WHEEL, 5, 2));
    assert.equal(strandOutlines(drawing, ROPE, () => CUT).length, drawing.crossings.length);
});
