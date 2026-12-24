/** Las trenzas de la teoría: el dibujo coincide con la curva, y se cierran en los nudos que dice la página. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
    braidCycles, braidId, braidPlaces, braidRopes, braidTopology, MAX_LETTERS, readBraid, STRAND_LIMITS,
    withStrands,
} from '../src/core/knots/braid.js';
import {buildKnot} from '../src/core/knots/catalog.js';
import {ENCYCLOPEDIA} from '../src/core/knots/encyclopedia.js';
import {braidEntry, findEntry} from '../src/core/knots/entries.js';
import {closedBraid} from '../src/core/knots/generators.js';
import {identify} from '../src/core/knots/identify.js';
import {Knot} from '../src/core/knots/knot.js';
import {findCrossings, FRONT, simplestView} from '../src/core/topology/crossings.js';
import {braidText} from '../src/ui/braid-figure.js';
import {FIRST_BRAID} from '../src/ui/braid-bench.js';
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

/** Trenzas al azar, repetibles, de todos los tamaños del banco. */
function randomBraids(count) {
    let state = 17;
    const upTo = (n) => (state = (state * 48271) % 2147483647) % n;
    const [least, most] = STRAND_LIMITS;
    return Array.from({length: count}, () => {
        const strands = least + upTo(most - least + 1);
        return {
            strands, word: Array.from({length: 1 + upTo(MAX_LETTERS)}, () => (
                (1 + upTo(strands - 1)) * (upTo(2) ? 1 : -1)))
        };
    });
}

test('la trenza en 3D, vista de frente, tiene los cruces de la figura, con su mano y sus colores', () => {
    for (const braid of randomBraids(40)) {
        const knot = buildKnot(braidEntry(braid)), seen = findCrossings(knot, FRONT);
        const expected = braidTopology(braid), name = braidId(braid);
        const summary = (crossings) => crossings
            .map(({overComponent, underComponent, sign}) => [overComponent, underComponent, sign].join()).sort();
        assert.equal(knot.components.length, braidCycles(braid).length, name);
        assert.deepEqual(summary(seen), summary(expected), name);
    }
});

test('toda trenza del banco se puede ver en 3D, y su dirección la guarda', () => {
    for (const braid of randomBraids(60)) {
        const id = braidId(braid);
        assert.deepEqual(readBraid(id), braid);
        assert.ok(findEntry(id)?.identity, id);
    }
    // Las más cargadas
    for (const strands of [2, 3, 4, 5]) {
        for (const pick of [() => 1, () => strands - 1, (k) => 1 + k % (strands - 1)]) {
            const word = Array.from({length: MAX_LETTERS}, (_, k) => pick(k) * (k % 2 ? -1 : 1));
            assert.ok(braidEntry({strands, word}), braidId({strands, word}));
            assert.ok(braidEntry({strands, word: word.map(Math.abs)}));
        }
    }
    for (const wrong of ['trenza-1-a', 'trenza-6-a', 'trenza-3-c', 'trenza-3-', `trenza-2-${'a'.repeat(11)}`,
        'TRENZA-2-a']) assert.equal(readBraid(wrong), null, wrong);
});

test('la trenza con que empieza el banco es el ocho sin su último cruce, como dice la página', () => {
    const eight = {...FIRST_BRAID, word: [...FIRST_BRAID.word, -2]};
    assert.deepEqual(eight.word, BRAIDS.find(({symbol}) => symbol === '4₁').word);
    assert.equal(braidEntry(eight).symbol, '4₁');
    assert.notEqual(braidEntry(FIRST_BRAID).symbol, '4₁');
});

test('con menos hebras se van los cruces que no tienen lugar', () => {
    assert.deepEqual(withStrands({strands: 4, word: [1, -3, 2, 3]}, 3), {strands: 3, word: [1, 2]});
});
