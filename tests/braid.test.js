/** Las trenzas de la teoría: el dibujo coincide con la curva, y se cierran en los nudos que dice la página. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {ENCYCLOPEDIA} from '../src/core/knots/encyclopedia.js';
import {closedBraid} from '../src/core/knots/generators.js';
import {identify} from '../src/core/knots/identify.js';
import {Knot} from '../src/core/knots/knot.js';
import {simplestView} from '../src/core/topology/crossings.js';
import {braidPlaces, braidRopes, braidText} from '../src/ui/braid-figure.js';
import {BRAIDS} from '../src/ui/theory-page.js';

const VERTICES = 240;
/** Qué es la trenza cerrada: sus símbolos, o ninguno si no se la reconoce. */
function closureOf({strands, word}) {
    const knot = Knot.fromCurves(closedBraid(strands, word), VERTICES);
    const pieces = identify(knot.components.length, simplestView(knot).crossings);
    return pieces.flatMap(({entries}) => entries.map(({symbol}) => symbol));
}

test('cada trenza de la página se cierra en su nudo', () => {
    for (const braid of BRAIDS) assert.deepEqual(closureOf(braid), [braid.symbol]);
});

test('las cuerdas del dibujo son las de la curva', () => {
    for (const braid of [...BRAIDS, {strands: 4, word: [1, 3, 2]}, {strands: 3, word: [1]}]) {
        const ropes = new Set(braidRopes(braid)), curves = closedBraid(braid.strands, braid.word);
        assert.equal(ropes.size, curves.length);
        // En cada altura, una hebra por lugar
        const places = braidPlaces(braid);
        for (let row = 0; row <= braid.word.length; row++) {
            assert.equal(new Set(places.map((all) => all[row])).size, braid.strands);
        }
    }
});

test('los cambios que cuenta la teoría no cambian el nudo', () => {
    const same = [
        {strands: 2, word: [1, 1, 1]}, {strands: 2, word: [1, 1, 1, 1, -1]},
        // Una hebra más, con un solo cruce; y el último cruce, al comienzo
        {strands: 3, word: [1, 1, 1, 2]}, {strands: 3, word: [1, 1, 1, -2]}, {strands: 3, word: [2, 1, 1, 1]},
        // σ₁σ₂σ₁ = σ₂σ₁σ₂
        {strands: 3, word: [1, 2, 1, 1]}, {strands: 3, word: [2, 1, 2, 1]},
    ];
    for (const braid of same) assert.deepEqual(closureOf(braid), ['3₁'], braidText(braid));
    // Hay nudos que no salen con dos hebras: al ocho no lo da ninguna corta
    for (let n = -7; n <= 7; n++) {
        const word = Array.from({length: Math.abs(n)}, () => Math.sign(n));
        if (n % 2) assert.ok(!closureOf({strands: 2, word}).includes('4₁'));
    }
});

test('los cruces se escriben con su lugar y su signo', () => {
    assert.equal(braidText({strands: 3, word: [1, -2]}), 'σ₁σ₂⁻¹');
    assert.ok(BRAIDS.every(({symbol}) => ENCYCLOPEDIA.some((entry) => entry.symbol === symbol)));
});
