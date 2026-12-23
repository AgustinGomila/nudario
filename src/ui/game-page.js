/**
 * GamePage — La página del juego «Anudar o no anudar»: contra la máquina, o entre dos personas en el mismo equipo.
 *
 * Cada jugada va en dos partes, para no perderla por un toque de más: tocar un cruce muestra cómo quedaría, tocarlo de
 * nuevo lo da vuelta, y recién el botón la juega.
 */

import {planeDistance} from '../core/geometry/vectors.js';
import {
    BOARDS, favoriteOf, KnottingGame, Level, opponentOf, Role, shadowOf, withLevels,
} from '../core/games/knotting-game.js';
import {BOARD, drawingId, pointAt, topologyOf} from '../core/knots/drawing.js';
import {identify} from '../core/knots/identify.js';
import {PRESS_KEYS} from './diagram-svg.js';
import {identityText} from './knot-text.js';
import {CssClass, findElement, GameId, OptionGroup, optionsOf} from './page.js';
import {createSvg, createSwitch, strandPaths} from './strand-paths.js';
import {STRINGS} from './strings.js';

/** @enum {string} — contra quién se juega */
export const Rival = Object.freeze({MACHINE: 'machine', PERSON: 'person'});

/** Por nivel de la máquina: con qué frecuencia piensa su jugada, en lugar de hacer cualquiera. */
export const CARE = Object.freeze({beginner: 0.3, middle: 0.75, perfect: 1});

/** El tablero del comienzo. */
export const FIRST_BOARD = '7-4';

/** Lo que espera la máquina, para que se vea qué jugó. */
const MACHINE_DELAY_MS = 800;
/** Medidas en el tablero, de lado BOARD: el grosor de la cuerda, y el radio de un cruce para tocarlo. */
const ROPE = 24, REACH = 74;
/** Entre dos cruces vecinos queda al menos esta parte de la distancia sin tapar. */
const GAP = 0.1;
/** Grosor en la muestra de un tablero, que se dibuja mucho más chico. */
const SAMPLE_ROPE = 44;
/** Corte a cada lado de un cruce resuelto, en grosores de la cuerda. */
const CUT = 1.1;

const TEXT = STRINGS.game;

export class GamePage {
    /** @param {Document} document — juego.html */
    constructor(document) {
        const find = (id) => findElement(document, id);
        this._document = document;
        this._board = find(GameId.BOARD);
        this._status = find(GameId.STATUS);
        this._detail = find(GameId.DETAIL);
        this._play = find(GameId.PLAY);
        this._undo = find(GameId.UNDO);
        this._hint = find(GameId.HINT);
        this._hintText = find(GameId.HINT_TEXT);
        this._final = find(GameId.FINAL);
        this._finalLink = find(GameId.FINAL_LINK);
        /** El cruce elegido y cómo quedaría. @type {import('../core/games/knotting-game.js').Move|null} */
        this._chosen = null;
        /** El turno pendiente de la máquina. */
        this._timer = 0;
    }

    start() {
        const document = this._document;
        this._showBoards();
        this._showFavorites();
        this._board.setAttribute('viewBox', `0 0 ${BOARD} ${BOARD}`);
        for (const group of [OptionGroup.GAME_BOARD, OptionGroup.GAME_RIVAL, OptionGroup.GAME_ROLE,
            OptionGroup.GAME_FIRST]) {
            for (const option of optionsOf(document, group)) option.addEventListener('change', () => this._begin());
        }
        findElement(document, GameId.RESTART).addEventListener('click', () => this._begin());
        this._play.addEventListener('click', () => this._confirm());
        this._undo.addEventListener('click', () => this._goBack());
        this._hint.addEventListener('change', () => this._showHint());
        this._begin();
    }

    /** @param {string} group — OptionGroup */
    _valueOf(group) {
        return optionsOf(this._document, group).find(({checked}) => checked).value;
    }

    /** Role de la máquina; null entre dos personas. */
    get _machine() {
        return this._valueOf(OptionGroup.GAME_RIVAL) === Rival.MACHINE
            ? opponentOf(this._valueOf(OptionGroup.GAME_ROLE)) : null;
    }

    get _isMachineTurn() {
        return !this.game.winner && this.game.turn === this._machine;
    }

    /** Una partida nueva, con lo elegido. */
    _begin() {
        this.game = new KnottingGame(this._valueOf(OptionGroup.GAME_BOARD), this._valueOf(OptionGroup.GAME_FIRST));
        for (const id of [GameId.ROLE, GameId.LEVEL]) findElement(this._document, id).disabled = !this._machine;
        this._continue();
    }

    /** Muestra la partida, y si le toca a la máquina, la hace jugar. */
    _continue() {
        clearTimeout(this._timer);
        this._chosen = null;
        this._show();
        if (!this._isMachineTurn) return;
        this._timer = setTimeout(() => {
            this.game.play(this.game.suggest(CARE[this._valueOf(OptionGroup.GAME_LEVEL)], Math.random));
            this._continue();
        }, MACHINE_DELAY_MS);
    }

    /** @param {number} crossing — el que se tocó */
    _choose(crossing) {
        const {game} = this;
        if (game.winner || this._isMachineTurn || game.levels[crossing] !== Level.OPEN) return;
        const again = this._chosen?.crossing === crossing && this._chosen.level === Level.FIRST_OVER;
        this._chosen = {crossing, level: again ? Level.SECOND_OVER : Level.FIRST_OVER};
        this._show();
    }

    _confirm() {
        if (!this._chosen) return;
        this.game.play(this._chosen);
        // El botón se apaga: con el teclado, se sigue desde el tablero
        this._board.focus({preventScroll: true});
        this._continue();
    }

    /** Deshace la última jugada; contra la máquina, hasta la última propia. */
    _goBack() {
        const {game} = this, machine = this._machine;
        do game.undo(); while (game.history.length && game.turn === machine);
        this._continue();
    }

    /** Si hay una jugada propia para deshacer: la máquina pudo haber empezado. */
    get _canGoBack() {
        const {history, first} = this.game;
        return history.length > (first === this._machine ? 1 : 0);
    }

    _show() {
        const {game} = this, {winner, turn} = game, machine = this._machine;
        this._draw();
        this._play.disabled = !this._chosen;
        this._undo.disabled = !this._canGoBack;
        this._status.dataset.winner = winner ?? '';
        if (winner) {
            this._status.textContent = machine ? TEXT.over[winner === machine ? 'lost' : 'won'] : TEXT.wins[winner];
            this._detail.textContent = this._resultText(winner);
        } else {
            this._status.textContent = this._isMachineTurn ? TEXT.thinking : machine ? TEXT.yourTurn : TEXT.turn[turn];
            this._detail.textContent = this._chosen ? TEXT.chosen : TEXT.goal[turn];
        }
        this._final.hidden = !winner;
        if (winner) this._finalLink.hash = drawingId(withLevels(shadowOf(game.board), game.levels));
        this._showHint();
    }

    /** Qué nudo quedó. @param {string} winner — Role */
    _resultText(winner) {
        const {board, levels} = this.game;
        if (levels.includes(Level.OPEN)) return TEXT.settled[winner];
        return identityText(identify(1, topologyOf(withLevels(shadowOf(board), levels))));
    }

    _showHint() {
        const {winner, favorite} = this.game;
        this._hintText.textContent = this._hint.checked && !winner ? TEXT.favorite[favorite] : '';
    }

    _draw() {
        const {game, _chosen: chosen} = this, {levels} = game, last = game.history.at(-1)?.crossing;
        const shown = chosen ? levels.with(chosen.crossing, chosen.level) : levels;
        const drawing = withLevels(shadowOf(game.board), shown), points = drawing.crossings.map(({point}) => point);
        const strands = this._strands(drawing, shown, ROPE);
        const isClosed = Boolean(game.winner) || this._isMachineTurn;
        // Al redibujar se pierde el foco: vuelve al mismo cruce
        const focused = this._switches?.findIndex((element) => element.matches(':focus')) ?? -1;
        this._switches = points.map((point, k) => {
            const nearest = Math.min(...points.filter((other) => other !== point)
                .map((other) => planeDistance(point, other)));
            const circle = createSwitch(this._document, point, Math.min(REACH, nearest * (1 - GAP) / 2),
                TEXT.crossing(k + 1, shown[k], chosen?.crossing === k));
            circle.classList.toggle(CssClass.OPEN, levels[k] === Level.OPEN);
            circle.classList.toggle(CssClass.CHOSEN, chosen?.crossing === k);
            circle.classList.toggle(CssClass.LAST, last === k);
            circle.setAttribute('aria-disabled', String(isClosed || levels[k] !== Level.OPEN));
            circle.addEventListener('click', () => this._choose(k));
            circle.addEventListener('keydown', (e) => {
                if (!PRESS_KEYS.includes(e.key)) return;
                e.preventDefault();
                this._choose(k);
            });
            return circle;
        });
        this._board.replaceChildren(...strands, ...this._switches);
        this._switches[focused]?.focus();
    }

    /**
     * La cuerda, cortada solo en los cruces resueltos: en los demás no se ve cuál pasa por arriba.
     * @param {import('../core/knots/drawing.js').Drawing} drawing
     * @param {number[]} levels — Level de cada cruce
     * @param {number} rope — grosor
     */
    _strands(drawing, levels, rope) {
        const paths = strandPaths(this._document, drawing, (k, {curve, at}) => {
            if (levels[k] === Level.OPEN) return 0;
            const points = drawing.smooth[curve];
            return CUT * rope / planeDistance(pointAt(points, at - 0.5), pointAt(points, at + 0.5));
        });
        for (const path of paths) path.style.strokeWidth = String(rope);
        return paths;
    }

    /** Las muestras de los tableros, para elegir uno. */
    _showBoards() {
        const document = this._document;
        findElement(document, GameId.BOARDS).append(...Object.entries(BOARDS).map(([board, {symbol}]) => {
            const label = document.createElement('label'), input = document.createElement('input');
            const sample = createSvg(document, 'svg', CssClass.SAMPLE), name = document.createElement('span');
            const count = document.createElement('span');
            const shadow = shadowOf(board), levels = shadow.crossings.map(() => Level.OPEN);
            Object.assign(input, {
                type: 'radio', name: OptionGroup.GAME_BOARD, value: board, checked: board === FIRST_BOARD,
                autocomplete: 'off',
            });
            sample.setAttribute('viewBox', `0 0 ${BOARD} ${BOARD}`);
            sample.setAttribute('aria-hidden', 'true');
            sample.append(...this._strands(shadow, levels, SAMPLE_ROPE));
            name.textContent = symbol;
            count.className = CssClass.CROSSINGS;
            count.textContent = TEXT.crossings(levels.length);
            label.append(input, sample, name, count);
            return label;
        }));
    }

    /** La tabla de quién gana en cada tablero, según quién empiece. */
    _showFavorites() {
        const document = this._document;
        findElement(document, GameId.FAVORITES).append(...Object.entries(BOARDS).map(([board, {symbol}]) => {
            const row = document.createElement('tr'), head = document.createElement('th');
            head.scope = 'row';
            head.textContent = symbol;
            row.append(head, ...Object.values(Role).map((first) => {
                const cell = document.createElement('td');
                cell.textContent = TEXT.role[favoriteOf(board, first)];
                return cell;
            }));
            return row;
        }));
    }
}
