/**
 * tours.js — Los recorridos sugeridos: qué nudo y qué opciones muestra cada paso. Sus textos están en STRINGS.tours.
 */

import {Repulsion} from '../core/dynamics/relaxer.js';
import {ElementId, OverlayPage, Topic} from './page.js';

/**
 * Cómo queda la app en un paso. Lo que no se nombra vuelve a su valor inicial.
 * @typedef {Object} TourStep
 * @property {string} knot — id del catálogo
 * @property {readonly string[]} layers — casillas prendidas (LAYERS); las demás se apagan
 * @property {string} topic — Topic a la vista en el panel
 * @property {string} repulsion — Repulsion
 * @property {boolean} relaxing — false: en pausa
 * @property {Readonly<Record<string, number>>} numbers — controles deslizantes, por ElementId
 */

/**
 * Un paso; sin `options`, con la repulsión cercana y en movimiento.
 * @param {string} knot
 * @param {string} topic
 * @param {string[]} [layers]
 * @param {{repulsion?: string, relaxing?: boolean, numbers?: Record<string, number>}} [options]
 * @returns {Readonly<TourStep>}
 */
export const step = (
    knot, topic, layers = [], {repulsion = Repulsion.NEAR, relaxing = true, numbers = {}} = {},
) => Object.freeze({knot, topic, layers: Object.freeze(layers), repulsion, relaxing, numbers: Object.freeze(numbers)});

/** Los pulsos que más rápido aflojan el círculo enredado, de los que se probaron: ver tests/tour-wave.test.js. */
const LOOSENING_WAVE = Object.freeze({
    [ElementId.WAVE_AMPLITUDE]: 2, [ElementId.WAVE_LENGTH]: 30, [ElementId.WAVE_PERIOD]: 100,
    [ElementId.WAVE_PULSES]: 2,
});
/** Con el período mínimo la cuerda vibra, y a ratos el trébol se aprieta. */
const TIGHTENING_WAVE = Object.freeze({
    [ElementId.WAVE_AMPLITUDE]: 3, [ElementId.WAVE_LENGTH]: 40, [ElementId.WAVE_PERIOD]: 20,
    [ElementId.WAVE_PULSES]: 1,
});

/** @enum {string} */
export const TourId = Object.freeze({
    TREFOIL: 'trefoil', CIRCLE: 'circle', RINGS: 'rings', FOUR: 'four', LOOSE: 'loose', SHAKE: 'shake',
});

/**
 * Por TourId, en el orden en que se ofrecen. `section`: la de la teoría que sigue el tema.
 * @type {Readonly<Record<string, {section: string, steps: readonly TourStep[]}>>}
 */
export const TOURS = Object.freeze({
    [TourId.TREFOIL]: {
        section: 'colores', steps: [
            step('trefoil', Topic.KNOTS),
            step('trefoil', Topic.DIAGRAMS, [ElementId.MOVES]),
            step('trefoil', Topic.DIAGRAMS, [ElementId.COLOR_ARCS]),
            step('tangledCircle', Topic.DIAGRAMS, [ElementId.COLOR_ARCS], {relaxing: false}),
        ],
    },
    [TourId.CIRCLE]: {
        section: 'nudo', steps: [
            step('tangledCircle', Topic.DATA, [], {relaxing: false}),
            step('tangledCircle', Topic.MOTION, [], {repulsion: Repulsion.FAR}),
            step('figureEight', Topic.DATA),
        ],
    },
    [TourId.RINGS]: {
        section: 'enlace', steps: [
            step('hopf', Topic.DIAGRAMS, [ElementId.SIGNS]),
            step('whitehead', Topic.DIAGRAMS, [ElementId.SIGNS]),
            step('borromean', Topic.DATA),
        ],
    },
    [TourId.FOUR]: {
        section: 'cuatro', steps: [
            step('trefoil', Topic.FOUR),
            step('trefoil', Topic.FOUR, [ElementId.FOUR]),
            step('trefoil', Topic.FOUR, [ElementId.UNTANGLE]),
        ],
    },
    [TourId.LOOSE]: {
        section: 'cambiar', steps: [
            step('trefoil', Topic.DIAGRAMS, [ElementId.CHANGE_CROSSINGS]),
            step('cinquefoil', Topic.DIAGRAMS, [ElementId.CHANGE_CROSSINGS]),
            step('brunnianChain', Topic.KNOTS),
        ],
    },
    [TourId.SHAKE]: {
        section: 'relajacion', steps: [
            step('tangledCircle', Topic.MOTION, [ElementId.WAVE], {numbers: LOOSENING_WAVE}),
            step('tangledCircle', Topic.MOTION, [ElementId.WAVE], {
                repulsion: Repulsion.FAR, numbers: LOOSENING_WAVE,
            }),
            step('trefoil', Topic.MOTION, [ElementId.WAVE], {numbers: LOOSENING_WAVE}),
            step('trefoil', Topic.MOTION, [ElementId.WAVE], {numbers: TIGHTENING_WAVE}),
        ],
    },
});

/**
 * Dónde sigue el tema de un recorrido.
 * @param {string} id — TourId
 */
export const tourLink = (id) => `${OverlayPage.THEORY}.html#${TOURS[id].section}`;
