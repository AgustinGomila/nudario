/**
 * page.js — Los nombres que el código comparte con las páginas y los estilos.
 *
 * Están juntos para que cambiar uno sea cambiarlo acá: `tests/page.test.js` comprueba que existan del otro lado.
 */

import {MoveType} from '../core/topology/reidemeister.js';

/**
 * Dónde va un cartel sobre el dibujo: el CSS decide si lo corre para que no se corte, o si lo escribe sobre la pared.
 * @enum {string}
 */
export const PlaceProperty = Object.freeze({X: '--x', Y: '--y', ON_WALL: '--on-wall', ALIGN: '--align'});
/** Propiedad CSS con el color de la cuerda de un botón. */
export const ROPE_COLOR = '--rope';

/** @enum {string} — id de los elementos de index.html que el código busca */
export const ElementId = Object.freeze({
    STAGE: 'stage',
    WALL_LABELS: 'wall-labels',
    MOVE_LABELS: 'move-labels',
    NUMBER_LABELS: 'number-labels',
    KEYS_HINT: 'keys-hint',
    INSTALL: 'install',
    INSTALL_BUTTON: 'install-button',
    INSTALL_IOS: 'install-ios',
    KNOT_SYMBOL: 'knot-symbol',
    KNOT_NAME: 'knot-name',
    KNOT_NOTE: 'knot-note',
    PHASE: 'phase',
    STEPS: 'steps',
    ERROR: 'error',
    TOPICS: 'topics',
    PANEL: 'panel',
    PANEL_HIDE: 'panel-hide',
    LAYERS: 'layers',
    WELCOME: 'welcome',
    WELCOME_TOUR: 'welcome-tour',
    WELCOME_CLOSE: 'welcome-close',
    TOURS: 'tours',
    TOUR: 'tour',
    TOUR_TITLE: 'tour-title',
    TOUR_COUNT: 'tour-count',
    TOUR_TEXT: 'tour-text',
    TOUR_MORE: 'tour-more',
    TOUR_PREVIOUS: 'tour-previous',
    TOUR_NEXT: 'tour-next',
    TOUR_CLOSE: 'tour-close',
    UNKNOTTING_OPEN: 'unknotting-open',
    UNKNOTTING: 'unknotting',
    UNKNOTTING_COUNT: 'unknotting-count',
    UNKNOTTING_TEXT: 'unknotting-text',
    UNKNOTTING_LEVELS: 'unknotting-levels',
    UNKNOTTING_MORE: 'unknotting-more',
    UNKNOTTING_AGAIN: 'unknotting-again',
    UNKNOTTING_NEXT: 'unknotting-next',
    UNKNOTTING_CLOSE: 'unknotting-close',
    OVERLAY: 'overlay',
    OVERLAY_BODY: 'overlay-body',
    OVERLAY_APART: 'overlay-apart',
    OVERLAY_CLOSE: 'overlay-close',
    CATALOG: 'catalog',
    DRAWING_OPEN: 'drawing-open',
    DRAWING: 'drawing',
    DRAWING_CLOSE: 'drawing-close',
    DRAWING_BOARD: 'drawing-board',
    DRAWING_STATUS: 'drawing-status',
    DRAWING_UNDO: 'drawing-undo',
    DRAWING_CLEAR: 'drawing-clear',
    DRAWING_SHOW: 'drawing-show',
    CELTIC_OPEN: 'celtic-open',
    CELTIC: 'celtic',
    CELTIC_CLOSE: 'celtic-close',
    CELTIC_BOARD: 'celtic-board',
    CELTIC_COLUMNS: 'celtic-columns',
    CELTIC_COLUMNS_NAME: 'celtic-columns-name',
    CELTIC_ROWS: 'celtic-rows',
    CELTIC_ROWS_NAME: 'celtic-rows-name',
    CELTIC_CLEAR: 'celtic-clear',
    CELTIC_SYMMETRIC: 'celtic-symmetric',
    CELTIC_STATUS: 'celtic-status',
    CELTIC_SHOW: 'celtic-show',
    EXPORT_OPEN: 'export-open',
    EXPORT: 'export',
    EXPORT_CLOSE: 'export-close',
    EXPORT_SIZE: 'export-size',
    EXPORT_INFO: 'export-info',
    EXPORT_STL: 'export-stl',
    EXPORT_OBJ: 'export-obj',
    RELAX_TOGGLE: 'relax-toggle',
    RESTART: 'restart',
    UNTANGLE: 'untangle',
    HEIGHT_SCALE: 'height-scale',
    SPEED: 'speed',
    REPULSION_STRENGTH: 'repulsion-strength',
    INERTIA: 'inertia',
    WAVE: 'wave',
    PINNING: 'pinning',
    GRAVITY: 'gravity',
    GRAVITY_STRENGTH: 'gravity-strength',
    WAVE_AMPLITUDE: 'wave-amplitude',
    WAVE_LENGTH: 'wave-length',
    WAVE_PERIOD: 'wave-period',
    WAVE_PULSES: 'wave-pulses',
    WAVE_SINGLE: 'wave-single',
    WAVE_ROPES: 'wave-ropes',
    RADIUS: 'radius',
    ROPE_OPACITY: 'rope-opacity',
    /** El cuadro que flota sobre el dibujo, y la casilla que lo muestra. */
    LIVE: 'live',
    LIVE_TITLE: 'live-title',
    LIVE_BODY: 'live-body',
    LIVE_CLOSE: 'live-close',
    LIVE_MARBLE: 'live-marble',
    LIVE_DATA: 'live-data',
    /** La ventana de diagnóstico, que flota igual, y su casilla. */
    DIAGNOSTICS: 'diagnostics',
    DIAGNOSTICS_TITLE: 'diagnostics-title',
    DIAGNOSTICS_BODY: 'diagnostics-body',
    DIAGNOSTICS_CLOSE: 'diagnostics-close',
    DIAGNOSTICS_VALUES: 'diagnostics-values',
    DIAGNOSTICS_EVENTS: 'diagnostics-events',
    DIAGNOSTICS_DOWNLOAD: 'diagnostics-download',
    DIAGNOSTICS_COPY: 'diagnostics-copy',
    DIAGNOSTICS_STATUS: 'diagnostics-status',
    DIAGNOSTICS_ON: 'diagnostics-on',
    /** La prueba de rendimiento: se abre desde la ayuda o desde el diagnóstico. */
    BENCHMARK: 'benchmark',
    BENCHMARK_OPEN: 'benchmark-open',
    BENCHMARK_FROM_PANEL: 'benchmark-from-panel',
    BENCHMARK_CLOSE: 'benchmark-close',
    BENCHMARK_INTRO: 'benchmark-intro',
    BENCHMARK_LENGTH: 'benchmark-length',
    BENCHMARK_NOTICE: 'benchmark-notice',
    BENCHMARK_START: 'benchmark-start',
    BENCHMARK_RUNNING: 'benchmark-running',
    BENCHMARK_SCENE: 'benchmark-scene',
    BENCHMARK_PROGRESS: 'benchmark-progress',
    BENCHMARK_RESULT: 'benchmark-result',
    BENCHMARK_LIST: 'benchmark-list',
    BENCHMARK_STATUS: 'benchmark-status',
    BENCHMARK_SHARE: 'benchmark-share',
    BENCHMARK_COPY: 'benchmark-copy',
    BENCHMARK_DOWNLOAD: 'benchmark-download',
    BENCHMARK_AGAIN: 'benchmark-again',
    WALLS: 'walls',
    WALL_OPACITY: 'wall-opacity',
    PLAIN_DIAGRAMS: 'plain-diagrams',
    COLOR_ARCS: 'color-arcs',
    BALANCED_NUMBERS: 'balanced-numbers',
    SIGNS: 'signs',
    CHANGE_CROSSINGS: 'change-crossings',
    CROSSING_BUTTONS: 'crossing-buttons',
    ROPES: 'ropes',
    MOVES: 'moves',
    HOLD_MOVES: 'hold-moves',
    SEIFERT: 'seifert',
    SEIFERT_OPACITY: 'seifert-opacity',
    SEIFERT_SHAPE: 'seifert-shape',
    FOUR: 'four',
    FOUR_ANGLE: 'four-angle',
    FOUR_PLAY: 'four-play',
    FOUR_SPEED: 'four-speed',
    AUTO_ROTATE: 'auto-rotate',
    TUMBLING: 'tumbling',
    ROTATION_SPEED: 'rotation-speed',
    CURVATURE_SCALE: 'curvature-scale',
    BEADS_HINT: 'beads-hint',
    RIBBON_OPTIONS: 'ribbon-options',
    RIBBON_WIDTH: 'ribbon-width',
    HALF_TURNS: 'half-turns',
    RIBBON_SIDES: 'ribbon-sides',
    MARBLE: 'marble',
    MARBLE_HINT: 'marble-hint',
    MARBLE_SPEED: 'marble-speed',
    MARBLE_TRAIL: 'marble-trail',
    RIDE: 'ride',
    RIDE_NEXT: 'ride-next',
    RIDE_DISTANCE: 'ride-distance',
    LOOK_AHEAD: 'look-ahead',
    ORIENTATION: 'orientation',
    ARROW_SIZE: 'arrow-size',
    RECENTER: 'recenter',
    MEASURE_COMPONENTS: 'measure-components',
    MEASURE_POLYNOMIAL: 'measure-polynomial',
    MEASURE_DETERMINANT: 'measure-determinant',
    MEASURE_LINKING: 'measure-linking',
    MEASURE_COLORINGS: 'measure-colorings',
    MEASURE_INTACT: 'measure-intact',
    MEASURE_ARCS: 'measure-arcs',
    ARCS: 'arcs',
    ARCS_DRAWING: 'arcs-drawing',
    ARCS_PAIRS: 'arcs-pairs',
    ALEXANDER_OPEN: 'alexander-open',
    ALEXANDER: 'alexander',
    ALEXANDER_NAME: 'alexander-name',
    ALEXANDER_CLOSE: 'alexander-close',
    ALEXANDER_DIAGRAM: 'alexander-diagram',
    ALEXANDER_BODY: 'alexander-body',
    ALEXANDER_PREVIOUS: 'alexander-previous',
    ALEXANDER_NEXT: 'alexander-next',
});

/** @enum {string} — id de la sección del panel de cada tema, en el orden de la barra */
export const Topic = Object.freeze({
    KNOTS: 'topic-knots', MOTION: 'topic-motion', LOOK: 'topic-look', DIAGRAMS: 'topic-diagrams',
    SURFACE: 'topic-surface', FOUR: 'topic-four', DATA: 'topic-data',
});

/** @enum {string} — páginas que se abren sobre el simulador: el nombre del archivo, y de la dirección */
export const OverlayPage = Object.freeze({
    ENCYCLOPEDIA: 'encyclopedia', PRACTICAL: 'practical-knots', DECORATIVE: 'decorative-knots', GAME: 'game',
    THEORY: 'theory',
});

/** @enum {string} — id de los elementos de theory.html que el código busca */
export const TheoryId = Object.freeze({
    ERROR: 'theory-error',
    INDEX: 'theory-index',
    PREVIOUS: 'theory-previous',
    NEXT: 'theory-next',
    VIEWS: 'theory-views',
    COLORING: 'theory-coloring',
    COLORING_RESULT: 'theory-coloring-result',
    COLORING_CLEAR: 'theory-coloring-clear',
    COLORING_SOLVE: 'theory-coloring-solve',
    LINKING: 'theory-linking',
    AUTOMATON: 'theory-automaton',
    AUTOMATON_RESULT: 'theory-automaton-result',
    AUTOMATON_STEP: 'theory-automaton-step',
    AUTOMATON_RUN: 'theory-automaton-run',
    AUTOMATON_SCRAMBLE: 'theory-automaton-scramble',
    AUTOMATON_RESTART: 'theory-automaton-restart',
    JONES: 'theory-jones',
    CHIRALITY: 'theory-chirality',
    CHIRALITY_RESULT: 'theory-chirality-result',
    ALTERNATION: 'theory-alternation',
    ARCS: 'theory-arcs',
    BRAIDS: 'theory-braids',
    BRAID_BOARD: 'theory-braid-board',
    BRAID_LETTERS: 'theory-braid-letters',
    BRAID_STRANDS: 'theory-braid-strands',
    BRAID_STRANDS_NAME: 'theory-braid-strands-name',
    BRAID_RESULT: 'theory-braid-result',
    BRAID_UNDO: 'theory-braid-undo',
    BRAID_CLEAR: 'theory-braid-clear',
    BRAID_OPEN: 'theory-braid-open',
    CAPSTAN: 'theory-capstan',
    PERKO: 'theory-perko',
    PERKO_PLAY: 'theory-perko-play',
    PERKO_POSITION: 'theory-perko-position',
    PERKO_RESULT: 'theory-perko-result',
    CELTIC_BOARD: 'theory-celtic-board',
    CELTIC_COLUMNS: 'theory-celtic-columns',
    CELTIC_COLUMNS_NAME: 'theory-celtic-columns-name',
    CELTIC_ROWS: 'theory-celtic-rows',
    CELTIC_ROWS_NAME: 'theory-celtic-rows-name',
    CELTIC_CLEAR: 'theory-celtic-clear',
    CELTIC_RESULT: 'theory-celtic-result',
    CELTIC_OPEN: 'theory-celtic-open',
    CATALOG: 'theory-catalog',
});

/** @enum {string} — id de los elementos de encyclopedia.html que el código busca */
export const EncyclopediaId = Object.freeze({
    ERROR: 'encyclopedia-error',
    GROUPING: 'encyclopedia-grouping',
    FILTERS: 'encyclopedia-filters',
    RESET: 'encyclopedia-reset',
    COUNT: 'encyclopedia-count',
    EXPLANATION: 'encyclopedia-explanation',
    GROUPS: 'encyclopedia-groups',
    DETAIL: 'encyclopedia-detail',
    DETAIL_TITLE: 'encyclopedia-detail-title',
    DETAIL_CLOSE: 'encyclopedia-detail-close',
    DETAIL_DRAWING: 'encyclopedia-detail-drawing',
    DETAIL_DATA: 'encyclopedia-detail-data',
    DETAIL_OPEN: 'encyclopedia-detail-open',
});

/** @enum {string} — id de los elementos de practical-knots.html que el código busca */
export const PracticalId = Object.freeze({
    ERROR: 'practical-error',
    CANVAS: 'practical-canvas',
    OUTCOME: 'practical-outcome',
    DETAIL: 'practical-detail',
    TAIL: 'practical-tail',
    RESTART: 'practical-restart',
    FRICTION: 'practical-friction',
    LOAD: 'practical-load',
    NAME: 'practical-name',
    NOTE: 'practical-note',
    CLOSED: 'practical-closed',
    CLOSED_LINK: 'practical-closed-link',
    STRIPE: 'practical-stripe',
    TRIAL: 'practical-trial',
    TIE: 'practical-tie',
    TYING: 'practical-tying',
    STEP: 'practical-step',
    STEP_TEXT: 'practical-step-text',
    STEP_NEXT: 'practical-step-next',
    STEP_PREVIOUS: 'practical-step-previous',
    STEP_SKIP: 'practical-step-skip',
});

/** @enum {string} — id de los elementos de decorative-knots.html que el código busca */
export const DecorativeId = Object.freeze({
    ERROR: 'decorative-error',
    CANVAS: 'decorative-canvas',
    NAME: 'decorative-name',
    ORIGIN: 'decorative-origin',
    STATE: 'decorative-state',
    DETAIL: 'decorative-detail',
    RELEASE: 'decorative-release',
    TURKS_HEAD: 'decorative-turks-head',
    LEADS: 'decorative-leads',
    BIGHTS: 'decorative-bights',
    WEAVE: 'decorative-weave',
    KNOWN: 'decorative-known',
    KNOWN_LINK: 'decorative-known-link',
    OPEN: 'decorative-open',
});

/** @enum {string} — id de los elementos de game.html que el código busca */
export const GameId = Object.freeze({
    ERROR: 'game-error',
    ROLE: 'game-role',
    LEVEL: 'game-level',
    BOARDS: 'game-boards',
    BOARD: 'game-board',
    STATUS: 'game-status',
    DETAIL: 'game-detail',
    PLAY: 'game-play',
    UNDO: 'game-undo',
    RESTART: 'game-restart',
    FINAL: 'game-final',
    FINAL_LINK: 'game-final-link',
    HINT: 'game-hint',
    HINT_TEXT: 'game-hint-text',
    FAVORITES: 'game-favorites',
});

/** Por MoveType: el id de su contador. */
export const MOVE_COUNTERS = Object.freeze({
    [MoveType.LOOP]: 'moves-1', [MoveType.PAIR]: 'moves-2', [MoveType.TRIANGLE]: 'moves-3',
});

/** @enum {string} — name de cada grupo de opciones, de las que se elige una; los ejes de giro, varias */
export const OptionGroup = Object.freeze({
    REPULSION: 'repulsion', ROTATION_AXIS: 'rotation-axis', RIBBON_PLANE: 'ribbon-plane', THEME: 'theme',
    CROSSING_ACTION: 'crossing-action', ROPE_SHAPE: 'rope-shape', ROPE_COLORING: 'rope-coloring',
    ALEXANDER_STAGE: 'alexander-stage', THEORY_KNOT: 'theory-knot',
    AUTOMATON_KNOT: 'automaton-knot', AUTOMATON_RULE: 'automaton-rule', AUTOMATON_MODULUS: 'automaton-modulus',
    AUTOMATON_ORDER: 'automaton-order',
    ENCYCLOPEDIA_KIND: 'encyclopedia-kind', CELTIC_LAYOUT: 'celtic-layout',
    THEORY_CELTIC_LAYOUT: 'theory-celtic-layout', PRACTICAL_KNOT: 'practical-knot',
    DECORATIVE_KNOT: 'decorative-knot',
    GAME_BOARD: 'game-board', GAME_RIVAL: 'game-rival', GAME_ROLE: 'game-role', GAME_FIRST: 'game-first',
    GAME_LEVEL: 'game-level',
});

/** @enum {string} — clases que pone el código */
export const CssClass = Object.freeze({
    CROSSING_BUTTON: 'crossing-button', LEVEL: 'level-chip', ROPE: 'rope-button',
    SHAPE_CHART: 'shape-chart', SHAPE_VALUE: 'shape-value', SHAPE_STEP: 'shape-step', PAUSED: 'is-paused',
    SHAPE_LINE: 'shape-line', SHAPE_DOT: 'shape-dot', SHAPE_FLOOR: 'shape-floor', SHAPE_POINTER: 'shape-pointer',
    CARD: 'card', CARDS: 'cards', CHIP: 'chip', COLLAPSED: 'is-collapsed', MOVE: 'move', NUMBER: 'arc-number',
    HINT: 'hint', SCROLL: 'scroll',
    MATRIX: 'matrix', VIEWS: 'views', EQUATION: 'equation', RESULT: 'result', ARC: 'arc', CROSSING: 'crossing',
    CURRENT: 'is-current', FOCUSED: 'is-focused', STRUCK: 'is-struck', BROKEN: 'is-broken',
    STRAND: 'strand', SWITCH: 'switch', PREVIEW: 'preview', PEN: 'pen', WALL: 'wall', DIAGRAM: 'diagram',
    ARC_GRID: 'arc-grid', BRAID: 'braid', CLOSING: 'closing',
    PAINTABLE: 'paintable', HIT: 'hit', CONTOUR: 'contour', WRONG: 'is-wrong', VALUED: 'is-valued',
    SAMPLE: 'sample', CROSSINGS: 'crossings', OPEN: 'is-open', CHOSEN: 'is-chosen', LAST: 'is-last',
    PROBLEM: 'is-problem', RUNNING: 'is-running', PAGED: 'is-paged',
});

/**
 * Clase de un arco según su papel en un cruce.
 * @param {string} role — ArcRole
 */
export const roleClass = (role) => `is-${role}`;

/**
 * Clase de un arco pintado.
 * @param {number} color — 0..2, como en coloring.js
 */
export const colorClass = (color) => `is-color-${color + 1}`;

/**
 * Las opciones de un grupo.
 * @param {ParentNode} parent
 * @param {string} group — OptionGroup
 * @returns {HTMLInputElement[]}
 */
export function optionsOf(parent, group) {
    return [...parent.querySelectorAll(`input[name="${group}"]`)];
}

/**
 * Busca un elemento que tiene que estar en la página.
 * @param {Document} document
 * @param {string} id — ElementId, TheoryId, EncyclopediaId, PracticalId o GameId
 * @returns {HTMLElement}
 */
export function findElement(document, id) {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Falta #${id} en la página`);
    return element;
}
