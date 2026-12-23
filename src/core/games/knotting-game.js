/**
 * knotting-game.js — «Anudar o no anudar» (To Knot or Not to Knot, de Henrich y otros, 2010).
 *
 * Se parte de la sombra de un nudo: su diagrama, sin decir qué hebra pasa por arriba en ningún cruce. Por turnos, cada
 * uno elige un cruce y lo decide. Uno quiere que al final haya un nudo, y el otro, que se pueda desatar.
 *
 * Con pocos cruces se puede mirar la partida entera. Cada cruce está sin decidir, o decidido de una de dos maneras: son
 * 3ⁿ posiciones, y de cada una se sabe quién gana si nadie se equivoca.
 */

import {resampleClosed} from '../geometry/curves.js';
import {codedDrawing} from '../knots/diagram-code.js';
import {createDrawing, topologyOf} from '../knots/drawing.js';
import {jonesPolynomial} from '../topology/jones.js';

/** @enum {string} — lo que busca cada uno */
export const Role = Object.freeze({KNOT: 'knot', UNKNOT: 'unknot'});

/** @enum {number} — cómo está un cruce: la primera hebra es la que llega antes, al recorrer la cuerda */
export const Level = Object.freeze({OPEN: 0, FIRST_OVER: 1, SECOND_OVER: 2});

/** Las dos maneras de resolver un cruce. */
const RESOLVED = Object.freeze([Level.FIRST_OVER, Level.SECOND_OVER]);
const LEVEL_COUNT = Object.keys(Level).length;

/**
 * Los tableros: el símbolo del nudo del que sale cada sombra, y su código (diagram-code.js).
 * @type {Readonly<Record<string, {symbol: string, code: string}>>}
 */
export const BOARDS = Object.freeze({
    '3-1': {symbol: '3₁', code: 'bca'}, '4-1': {symbol: '4₁', code: 'cdab'}, '5-2': {symbol: '5₂', code: 'dceab'},
    '6-3': {symbol: '6₃', code: 'cfeabd'}, '7-4': {symbol: '7₄', code: 'edfgacb'},
    '7-7': {symbol: '7₇', code: 'egfbacd'}, '8-12': {symbol: '8₁₂', code: 'fhegcadb'},
    '8-18': {symbol: '8₁₈', code: 'fghabcde'},
});

/** Puntos por paso de la cuerda por un cruce: menos deforman el dibujo, y más alargan su dirección. */
const POINTS_PER_PASS = 4;

/**
 * Una posición, vista hasta el final.
 * @typedef {Object} Solution
 * @property {Uint8Array[]} knotWins — por quién juega (0: quien anuda, 1: quien desanuda) y por posición: 1 si gana
 *   quien anuda
 * @property {Uint16Array} knotted — por posición: en cuántas de las maneras de terminarla queda anudado
 */

/**
 * @typedef {Object} Move
 * @property {number} crossing
 * @property {number} level — Level, resuelto
 */

/** @type {Map<string, import('../knots/drawing.js').Drawing>} */
const drawings = new Map();
/** @type {Map<string, Solution>} */
const solutions = new Map();

/** @param {string} role — Role */
export const opponentOf = (role) => (role === Role.KNOT ? Role.UNKNOT : Role.KNOT);

/**
 * La sombra de un tablero. Lo que dice de cada cruce no cuenta: ver withLevels().
 * @param {string} board — clave de BOARDS
 * @returns {import('../knots/drawing.js').Drawing}
 */
export function shadowOf(board) {
    if (!drawings.has(board)) {
        const {code} = BOARDS[board], [curve] = codedDrawing(code).smooth;
        const points = resampleClosed(curve.map(([x, y]) => [x, y, 0]), 2 * POINTS_PER_PASS * code.length);
        // Con los puntos redondeados, como los de un dibujo a mano: así el final se puede abrir en la app
        drawings.set(board, createDrawing([points.map(([x, y]) => [Math.round(x), Math.round(y)])]));
    }
    return drawings.get(board);
}

/**
 * El dibujo con sus cruces resueltos. En los que falten pasa por arriba la primera hebra.
 * @param {import('../knots/drawing.js').Drawing} drawing
 * @param {number[]} levels — Level de cada cruce
 * @returns {import('../knots/drawing.js').Drawing}
 */
export function withLevels(drawing, levels) {
    return {
        ...drawing,
        crossings: drawing.crossings.map((crossing, k) => ({...crossing, firstOver: levels[k] !== Level.SECOND_OVER})),
    };
}

/**
 * Si un diagrama de una cuerda está anudado. Con los cruces de un tablero, el polinomio de Jones alcanza: hasta 22,
 * solo el círculo tiene 1 (ver identify.js).
 * @param {import('../knots/drawing.js').Drawing} drawing
 */
export function isKnotted(drawing) {
    const {lowest, coefficients} = jonesPolynomial({components: drawing.curves}, topologyOf(drawing));
    return lowest !== 0 || coefficients.length > 1 || coefficients[0] !== 1;
}

/**
 * Todas las posiciones de un tablero, desde las terminadas hacia atrás. Se calcula una vez.
 * @param {string} board — clave de BOARDS
 * @returns {Solution}
 */
export function solve(board) {
    if (solutions.has(board)) return solutions.get(board);
    const shadow = shadowOf(board), count = shadow.crossings.length, size = LEVEL_COUNT ** count;
    const knotWins = [new Uint8Array(size), new Uint8Array(size)], knotted = new Uint16Array(size);
    // Resolver un cruce suma: las que siguen a una posición tienen un número mayor
    for (let position = size - 1; position >= 0; position--) {
        const levels = levelsAt(position, count), open = levels.indexOf(Level.OPEN);
        if (open < 0) {
            // Todo al revés es la imagen en el espejo, anudada o no igual que él: alcanza con uno de los dos
            const mirror = positionOf(levels.map((level) => LEVEL_COUNT - level));
            knotted[position] = mirror > position ? knotted[mirror] : Number(isKnotted(withLevels(shadow, levels)));
            for (const wins of knotWins) wins[position] = knotted[position];
            continue;
        }
        const [first, second] = RESOLVED.map((level) => position + level * LEVEL_COUNT ** open);
        knotted[position] = knotted[first] + knotted[second];
        const following = movesFrom(levels).map((move) => after(position, move));
        knotWins[0][position] = Number(following.some((next) => knotWins[1][next]));
        knotWins[1][position] = Number(following.every((next) => knotWins[0][next]));
    }
    const solution = {knotWins, knotted};
    solutions.set(board, solution);
    return solution;
}

/**
 * Quién gana si nadie se equivoca.
 * @param {string} board — clave de BOARDS
 * @param {string} turn — Role del que juega
 * @param {number} [position] — la del comienzo, si falta
 * @returns {string} Role
 */
export function favoriteOf(board, turn, position = 0) {
    return solve(board).knotWins[turn === Role.KNOT ? 0 : 1][position] ? Role.KNOT : Role.UNKNOT;
}

/** Los Level de una posición. @param {number} position @param {number} count — de cruces */
const levelsAt = (position, count) => Array.from({length: count}, (_, k) => (
    Math.floor(position / LEVEL_COUNT ** k) % LEVEL_COUNT));

/** El número de una posición. @param {number[]} levels */
const positionOf = (levels) => levels.reduce((sum, level, k) => sum + level * LEVEL_COUNT ** k, 0);

/** La posición que queda. @param {number} position @param {Move} move */
const after = (position, {crossing, level}) => position + level * LEVEL_COUNT ** crossing;

/** @param {number[]} levels @returns {Move[]} */
const movesFrom = (levels) => levels.flatMap((now, crossing) => (
    now === Level.OPEN ? RESOLVED.map((level) => ({crossing, level})) : []));

/** Una partida: de quién es el turno, qué cruces se resolvieron y si ya hay ganador. */
export class KnottingGame {
    /**
     * @param {string} board — clave de BOARDS
     * @param {string} first — Role de quien empieza
     */
    constructor(board, first) {
        this.board = board;
        this.first = first;
        /** @type {Move[]} */
        this.history = [];
    }

    /** Level de cada cruce. */
    get levels() {
        const levels = shadowOf(this.board).crossings.map(() => Level.OPEN);
        for (const {crossing, level} of this.history) levels[crossing] = level;
        return levels;
    }

    /** Role de quien juega ahora. */
    get turn() {
        return this.history.length % 2 ? opponentOf(this.first) : this.first;
    }

    get _position() {
        return positionOf(this.levels);
    }

    /** Role de quien ganó, aunque falten cruces si ya no cambian nada; null si la partida sigue. */
    get winner() {
        const open = this.levels.filter((level) => level === Level.OPEN).length;
        const knotted = solve(this.board).knotted[this._position];
        if (knotted === 0) return Role.UNKNOT;
        return knotted === RESOLVED.length ** open ? Role.KNOT : null;
    }

    /** Role de quien gana si de acá en más nadie se equivoca. */
    get favorite() {
        return favoriteOf(this.board, this.turn, this._position);
    }

    /** @returns {Move[]} las jugadas posibles; ninguna si terminó */
    get moves() {
        return this.winner ? [] : movesFrom(this.levels);
    }

    /** @param {Move} move — una de `moves` */
    play({crossing, level}) {
        if (this.winner || this.levels[crossing] !== Level.OPEN) throw new Error(`No se puede jugar en ${crossing}`);
        this.history.push({crossing, level});
    }

    /** Vuelve atrás una jugada. */
    undo() {
        this.history.pop();
    }

    /**
     * Una jugada para quien tiene el turno.
     * @param {number} care — de 0 a 1: con qué frecuencia piensa; si no, juega cualquier cosa
     * @param {() => number} random — de 0 a 1, como Math.random
     * @returns {Move}
     */
    suggest(care, random) {
        const {moves, turn, board, _position} = this, pick = (from) => from[Math.floor(random() * from.length)];
        if (random() >= care) return pick(moves);
        const winning = moves.filter((move) => favoriteOf(board, opponentOf(turn), after(_position, move)) === turn);
        if (winning.length) return pick(winning);
        // Perdida, si el otro no se equivoca: deja la mayor cantidad de finales a favor
        const {knotted} = solve(board), sign = turn === Role.KNOT ? 1 : -1;
        const hope = moves.map((move) => sign * knotted[after(_position, move)]), best = Math.max(...hope);
        return pick(moves.filter((_, k) => hope[k] === best));
    }
}
