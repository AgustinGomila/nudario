/** «Anudar o no anudar»: las reglas, quién gana según los artículos, y que la máquina juegue como dice. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
    BOARDS, favoriteOf, isKnotted, KnottingGame, Level, opponentOf, Role, shadowOf, solve, withLevels,
} from '../src/core/games/knotting-game.js';
import {drawingId, readDrawing, topologyOf} from '../src/core/knots/drawing.js';
import {identify} from '../src/core/knots/identify.js';
import {alexanderOf} from '../src/core/topology/alexander.js';

/** La notación de Conway de cada tablero que sale de un nudo racional. */
const CONWAY = {'3-1': '3', '4-1': '22', '5-2': '32', '6-3': '2112', '7-4': '313', '7-7': '21112', '8-12': '2222'};

/** Azar repetible. */
function randomFrom(seed) {
    let state = seed;
    return () => {
        state = (state * 48271) % 2147483647;
        return state / 2147483647;
    };
}

/** Juega una partida entera. @returns {string} Role */
function winnerOf(board, first, care, random) {
    const game = new KnottingGame(board, first);
    while (!game.winner) game.play(game.suggest(care[game.turn], random));
    return game.winner;
}

test('cada tablero es la sombra de su nudo: alternando, sale ese', () => {
    for (const [board, {symbol, code}] of Object.entries(BOARDS)) {
        const shadow = shadowOf(board);
        assert.equal(shadow.crossings.length, code.length, board);
        const [{entries, certain}] = identify(1, topologyOf(shadow));
        assert.deepEqual([entries.map((entry) => entry.symbol), certain], [[symbol], true]);
    }
});

test('en las sombras racionales gana quien dicen los teoremas de Johnson', () => {
    for (const [board, conway] of Object.entries(CONWAY)) {
        const digits = [...conway].map(Number), {length} = shadowOf(board).crossings;
        const isOdd = (n) => n % 2 === 1, middle = digits.slice(1, -1);
        // Impar en una sola punta, y par lo demás: gana quien desanuda. Con una sola cifra, basta que sea impar
        const isSafe = digits.length === 1 ? isOdd(digits[0])
            : isOdd(digits[0]) !== isOdd(digits.at(-1)) && !middle.some(isOdd);
        for (const first of Object.values(Role)) {
            const expected = isSafe ? Role.UNKNOT : isOdd(length) ? first : opponentOf(first);
            assert.equal(favoriteOf(board, first), expected, `${board}, empieza ${first}`);
        }
    }
});

test('en la del 8₁₈ siempre gana quien anuda, también por el determinante', () => {
    const shadow = shadowOf('8-18'), count = shadow.crossings.length;
    // Un determinante distinto de 1 asegura que está anudado; los demás se cuentan como desatados
    const surely = Array.from({length: 2 ** count}, (_, bits) => {
        const levels = shadow.crossings.map((_, k) => (bits >> k & 1 ? Level.FIRST_OVER : Level.SECOND_OVER));
        const drawing = withLevels(shadow, levels);
        const alexander = alexanderOf({components: drawing.curves}, topologyOf(drawing));
        return Math.abs(alexander.reduce((sum, c, i) => sum + (i % 2 ? -c : c), 0)) !== 1;
    });
    const known = new Map();
    const wins = (open, bits, knotPlays) => {
        if (open === 0) return surely[bits];
        const key = [open, bits, knotPlays].join();
        if (!known.has(key)) {
            const next = shadow.crossings.flatMap((_, k) => (
                open >> k & 1 ? [[open ^ 1 << k, bits], [open ^ 1 << k, bits | 1 << k]] : []));
            const result = ([o, b]) => wins(o, b, !knotPlays);
            known.set(key, knotPlays ? next.some(result) : next.every(result));
        }
        return known.get(key);
    };
    for (const first of Object.values(Role)) {
        assert.ok(wins(2 ** count - 1, 0, first === Role.KNOT), first);
        assert.equal(favoriteOf('8-18', first), Role.KNOT);
    }
});

test('la máquina perfecta no pierde nunca una partida que puede ganar', () => {
    const random = randomFrom(7);
    for (const board of Object.keys(BOARDS)) {
        for (const first of Object.values(Role)) {
            const favorite = favoriteOf(board, first), care = {[favorite]: 1, [opponentOf(favorite)]: 0.5};
            for (let k = 0; k < 25; k++) assert.equal(winnerOf(board, first, care, random), favorite, board);
        }
    }
});

test('termina apenas lo que falta ya no cambia nada, y no antes', () => {
    const random = randomFrom(11);
    for (const board of Object.keys(BOARDS)) {
        const game = new KnottingGame(board, Role.KNOT), shadow = shadowOf(board);
        while (true) {
            const {levels, winner} = game, open = levels.flatMap((level, k) => (level === Level.OPEN ? [k] : []));
            const results = new Set(Array.from({length: 2 ** open.length}, (_, bits) => {
                const full = [...levels];
                open.forEach((k, i) => {
                    full[k] = bits >> i & 1 ? Level.FIRST_OVER : Level.SECOND_OVER;
                });
                return isKnotted(withLevels(shadow, full)) ? Role.KNOT : Role.UNKNOT;
            }));
            assert.equal(winner, results.size === 1 ? [...results][0] : null, board);
            if (winner) break;
            game.play(game.suggest(0, random));
        }
        assert.deepEqual(game.moves, []);
        assert.throws(() => game.play({crossing: 0, level: Level.FIRST_OVER}));
    }
});

test('no se juega dos veces en el mismo cruce, y deshacer devuelve el turno', () => {
    const game = new KnottingGame('7-4', Role.UNKNOT), move = {crossing: 2, level: Level.SECOND_OVER};
    game.play(move);
    assert.deepEqual([game.turn, game.levels[2]], [Role.KNOT, Level.SECOND_OVER]);
    assert.throws(() => game.play(move));
    game.undo();
    assert.deepEqual([game.turn, game.levels[2]], [Role.UNKNOT, Level.OPEN]);
});

test('el final se abre en la app: su dirección guarda el mismo nudo', () => {
    const random = randomFrom(5);
    for (const board of Object.keys(BOARDS)) {
        const levels = shadowOf(board).crossings.map(() => (
            random() < 0.5 ? Level.FIRST_OVER : Level.SECOND_OVER)), final = withLevels(shadowOf(board), levels);
        const opened = readDrawing(drawingId(final));
        assert.deepEqual(opened.crossings.map(({firstOver}) => firstOver),
            final.crossings.map(({firstOver}) => firstOver), board);
        assert.equal(isKnotted(opened), isKnotted(final));
    }
});

test('la cuenta de finales coincide con la de los diagramas', () => {
    // Con tres cruces, solo los dos alternados son un trébol
    assert.equal(solve('3-1').knotted[0], 2);
});
