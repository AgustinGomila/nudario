/** view-options.js — Lo que se elige en el panel sobre cómo se ve el nudo y cómo se mueve. */

import {DEFAULT_INERTIA} from '../core/dynamics/relaxer.js';
import {unit} from '../core/geometry/vectors.js';
import {Turn} from '../core/topology/crossing-join.js';
import {AXES, Axis} from '../render/projection-room.js';
import {RibbonPlane} from '../render/ribbon-mesh.js';
import {LOOK_AHEAD, RIDE_DISTANCE} from '../render/ride-camera.js';
import {RopeShape} from '../render/rope-shape.js';
import {LiveFold} from './live-panel.js';

/**
 * Qué se hace en un cruce: pasar por abajo la hebra de arriba, o unirla con la otra doblando hacia un lado.
 * @enum {string}
 */
export const CrossingAction = Object.freeze({PASS: 'pass', LEFT: Turn.LEFT, RIGHT: Turn.RIGHT});

/**
 * De qué color va la cuerda: uno por cuerda, todos a lo largo de cada una, o según cuánto se dobla.
 * @enum {string}
 */
export const RopeColoring = Object.freeze({ROPE: 'rope', ALONG: 'along', CURVATURE: 'curvature'});

/** Sobre qué ejes puede girar solo el nudo: uno, o varios a la vez. Cada uno, los de Axis que combina, en orden. */
export const ROTATION_AXES = Object.freeze(['x', 'y', 'z', 'xy', 'xz', 'yz', 'xyz']);

/**
 * El eje que resulta. Girar sobre varios a la vez, a la misma velocidad, es girar sobre su diagonal.
 * @param {string} axes — de ROTATION_AXES
 * @returns {number[]} unitario
 */
export const rotationVector = (axes) => unit(AXES.map((axis) => (axes.includes(axis) ? 1 : 0)));

/**
 * @typedef {Object} ViewOptions
 * @property {number} radius — del tubo o de las cuentas, en lados; la cinta tiene su ancho
 * @property {string} shape — RopeShape
 * @property {number} ropeOpacity — 0..1, de la cuerda, con cualquier forma
 * @property {boolean} walls — las tres paredes con sus diagramas
 * @property {number} wallOpacity — 0..1; los diagramas se ven igual
 * @property {boolean} plainDiagrams — diagramas de un solo color, y no de los de la cuerda
 * @property {boolean} colorArcs — diagramas con tres colores
 * @property {boolean} balancedNumbers — un número por arco, en equilibrio: ver core/topology/equilibrium.js
 * @property {boolean} signs — signos de los cruces
 * @property {boolean} changeCrossings — botones en los cruces de las paredes, para cambiarlos
 * @property {string} crossingAction — CrossingAction: qué hacen
 * @property {boolean} seifert — superficie de Seifert
 * @property {number} seifertOpacity — 0..1
 * @property {string} coloring — RopeColoring
 * @property {number} ribbonWidth — en lados
 * @property {number} halfTurns — medios giros de la cinta en cada cuerda
 * @property {string} ribbonPlane — RibbonPlane
 * @property {boolean} marble — una canica que recorre la cuerda: ver showsMarble()
 * @property {number} marbleSpeed — lados por segundo
 * @property {boolean} marbleTrail — deja una estela en la cinta
 * @property {boolean} riding — se viaja con la canica; no se guarda para la próxima vez
 * @property {number} rideDistance — de viaje, del ojo a la canica, en lados; 0: encima de ella, o en su lugar
 * @property {number} lookAhead — de viaje, cuánto más adelante de la canica se mira, en lados; 0: a ella
 * @property {boolean} orientation — flechas en el sentido en que se recorre la cuerda
 * @property {number} arrowSize — largo de cada una, en lados
 * @property {boolean} moves — marcar los movimientos de Reidemeister
 * @property {boolean} holdMoves — frenar en cada uno
 * @property {boolean} fourPlay — en 4D, girar solo
 * @property {number} fourSpeed — radianes por segundo
 * @property {boolean} autoRotate — girar solo el nudo
 * @property {string} rotationAxis — de ROTATION_AXES: sobre qué eje, o sobre cuáles a la vez
 * @property {boolean} tumbling — ese eje también se mueve: ver Tumble
 * @property {number} rotationSpeed — radianes por segundo, con cualquier cantidad de ejes
 * @property {number} stepsPerFrame — pasos de relajación cada 1/60 s
 * @property {number} repulsionStrength — cuántas veces la de siempre
 * @property {number} inertia — parte de su movimiento que conserva la cuerda de un paso al otro
 * @property {boolean} live — el cuadro con los datos en vivo
 * @property {string} liveFold — LiveFold
 * @property {number} liveX — dónde está: ver LivePlace
 * @property {number} liveY — ídem
 * @property {boolean} diagnostics — la ventana de diagnóstico
 * @property {string} diagnosticsFold — LiveFold
 * @property {number} diagnosticsX — dónde está: ver LivePlace
 * @property {number} diagnosticsY — ídem
 * @property {boolean} waving — ondas que viajan por la cuerda
 * @property {boolean} gravity — el nudo cae al piso
 * @property {number} gravityStrength — ver Relaxer.gravity
 * @property {boolean} pinning — lo que se suelta queda fijo
 * @property {number} waveAmplitude — ver WaveShape en core/dynamics/wave.js
 * @property {number} waveLength — ídem
 * @property {number} wavePeriod — ídem
 * @property {number} wavePulses — ídem
 * @property {boolean} waveSingle — van por una sola cuerda
 * @property {number} waveRope — por cuál, según KnotSession.ropes; no se guarda para la próxima vez
 */

/** @type {Readonly<ViewOptions>} como está la primera vez; después manda lo guardado (settings.js) */
export const DEFAULT_VIEW = Object.freeze({
    radius: 0.36,
    shape: RopeShape.TUBE,
    ropeOpacity: 1,
    walls: true,
    wallOpacity: 1,
    plainDiagrams: false,
    colorArcs: false,
    balancedNumbers: false,
    signs: false,
    changeCrossings: false,
    crossingAction: CrossingAction.PASS,
    seifert: false,
    seifertOpacity: 0.55,
    coloring: RopeColoring.ROPE,
    ribbonWidth: 1.8,
    halfTurns: 1,
    ribbonPlane: RibbonPlane.FLAT,
    marble: false,
    marbleSpeed: 16,
    marbleTrail: true,
    riding: false,
    rideDistance: RIDE_DISTANCE,
    lookAhead: LOOK_AHEAD,
    orientation: false,
    arrowSize: 2,
    moves: false,
    holdMoves: false,
    fourPlay: true,
    fourSpeed: 0.5,
    autoRotate: false,
    rotationAxis: Axis.Y,
    tumbling: false,
    rotationSpeed: 0.25,
    stepsPerFrame: 6,
    repulsionStrength: 1,
    inertia: DEFAULT_INERTIA,
    live: true,
    liveFold: LiveFold.AUTO,
    liveX: 1,
    liveY: 0,
    diagnostics: false,
    diagnosticsFold: LiveFold.AUTO,
    diagnosticsX: 0,
    diagnosticsY: 1,
    waving: false,
    gravity: false,
    gravityStrength: 0.008,
    pinning: false,
    waveAmplitude: 1.5,
    waveLength: 20,
    wavePeriod: 240,
    wavePulses: 1,
    waveSingle: false,
    waveRope: 0,
});

/**
 * Si hay una canica a la vista. Por adentro de un tubo opaco, solo para quien viaja con ella.
 * @param {ViewOptions} view
 */
export function showsMarble({marble, shape, ropeOpacity, riding}) {
    return marble && (shape !== RopeShape.TUBE || ropeOpacity < 1 || riding);
}
