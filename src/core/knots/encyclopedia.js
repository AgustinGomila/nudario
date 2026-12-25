/**
 * encyclopedia.js — Los nudos primos de hasta diez cruces, y los enlaces primos de hasta nueve.
 *
 * Los de hasta ocho y siete cruces se arman con su notación de Conway, o con una trenza donde ella parte de un
 * poliedro. Los demás, con el código de su diagrama (knot-table.js). El orden dentro de cada cantidad de cruces es el
 * de las tablas de Rolfsen. De cada par de imágenes en el espejo figura una sola.
 * Las pruebas comprueban que todos sean distintos, y que ninguno tenga cruces de más.
 */

import {CATALOG} from './catalog.js';
import {codedDrawing, codedTopology} from './diagram-code.js';
import {subscript, superscript} from './digits.js';
import {liftDrawing} from './drawing.js';
import {closedBraid, torus} from './generators.js';
import {CODED} from './knot-table.js';
import {conway} from './tangles.js';

/**
 * @typedef {Object} EncyclopediaEntry
 * @property {string} id — «knot-8-5» o «link-7-2-6»: cruces, cuerdas si es un enlace, y orden
 * @property {string} symbol — notación de Alexander–Briggs / Rolfsen
 * @property {string} notation — de Conway; vacía si no se la conoce
 * @property {number} crossings — la menor cantidad posible
 * @property {number} components
 * @property {number} order — en su grupo de la tabla
 * @property {number} primes — de cuántos nudos primos es la suma: 1 si es primo, y 0 el círculo
 * @property {number} bridges — máximos que hacen falta, como mínimo, al mirarlo de costado
 * @property {number} vertices — resolución
 * @property {() => import('../geometry/curves.js').Point[][]} curves
 * @property {string|null} known — id en el catálogo, si está
 * @property {(() => ReturnType<typeof codedTopology>)|null} crossingList — sus cruces sin armar la curva, o null
 * @property {boolean} round — la curva ya sale redondeada: no hace falta relajarla para dibujarla
 * @property {boolean} chiral — se sabe que no es igual a su espejo, aunque su polinomio de Jones no lo muestre
 * @property {number} [pieces] — en cuántas partes se separa sin cortar nada; si falta, en una
 */

/** Vértices de base, y por cada cruce. */
export const BASE_VERTICES = 80, VERTICES_PER_CROSSING = 14;
/** Hebras de las trenzas de BRAIDS. */
const BRAID_STRANDS = 3;

/** Notaciones por cantidad de cuerdas y de cruces, en el orden de las tablas. */
const TABLE = Object.freeze({
    1: {
        3: ['3'], 4: ['22'], 5: ['5', '32'], 6: ['42', '312', '2112'],
        7: ['7', '52', '43', '313', '322', '2212', '21112'],
        8: ['62', '512', '44', '413', '3,3,2', '332', '4112', '2312', '3113', '3,21,2', '3212', '2222', '31112',
            '22112', '21,21,2', '.2.20', '.2.2', '8*', '3,3,-2', '3,21,-2', '21,21,-2'],
    },
    2: {
        2: ['2'], 4: ['4'], 5: ['212'], 6: ['6', '33', '222'],
        7: ['412', '3112', '232', '3,2,2', '21,2,2', '.2', '3,2,-2', '21,2,-2'],
    },
    3: {6: ['2,2,2', '6*', '2,2,-2'], 7: ['2,2,2+']},
});

/** Las que parten de un poliedro, como trenzas. */
const BRAIDS = Object.freeze({
    '6*': [1, -2, 1, -2, 1, -2], '.2': [1, 1, -2, 1, -2, 1, -2], '8*': [1, -2, 1, -2, 1, -2, 1, -2],
    '.2.20': [1, 1, -2, 1, 1, -2, 1, -2], '.2.2': [1, 1, -2, 1, -2, 1, -2, -2],
});

/**
 * El polinomio de Jones de estos es el de su imagen en el espejo, pero son quirales. De los nudos lo dicen las tablas.
 * El 9²₄₉ es una suma de tres ovillos, y las fracciones de ellos, 1/4 + 1/3 − 1/2, no dan cero.
 */
const CHIRAL = Object.freeze(['9₄₂', '10₄₈', '10₇₁', '10₉₁', '10₁₀₄', '10₁₂₅', '9²₄₉']);

/** @type {readonly EncyclopediaEntry[]} — por cruces, después por cuerdas y por orden */
export const ENCYCLOPEDIA = Object.freeze([
    createEntry(0, 1, 1, '0', () => torus(1, 0)),
    ...Object.entries(TABLE).flatMap(([components, byCrossings]) => (
        Object.entries(byCrossings).flatMap(([crossings, notations]) => notations.map((notation, k) => (
            createEntry(Number(crossings), Number(components), k + 1, notation, () => curvesOf(notation))))))),
    ...Object.entries(CODED).flatMap(([components, byCrossings]) => (
        Object.entries(byCrossings).flatMap(([crossings, items]) => items.map((item, k) => {
            const [code, notation = ''] = item.split(' ');
            return createEntry(Number(crossings), Number(components), k + 1, notation,
                (vertices) => liftDrawing(codedDrawing(code), vertices), () => codedTopology(code));
        })))),
].sort((a, b) => a.crossings - b.crossings || a.components - b.components || a.order - b.order));

/** @param {string} notation — de Conway */
function curvesOf(notation) {
    return Object.hasOwn(BRAIDS, notation) ? closedBraid(BRAID_STRANDS, BRAIDS[notation]) : conway(notation);
}

/**
 * @param {number} crossings
 * @param {number} components
 * @param {number} order
 * @param {string} notation — de Conway
 * @param {(vertices: number) => import('../geometry/curves.js').Point[][]} curves
 * @param {EncyclopediaEntry['crossingList']} [crossingList]
 * @returns {EncyclopediaEntry}
 */
function createEntry(crossings, components, order, notation, curves, crossingList = null) {
    const vertices = BASE_VERTICES + VERTICES_PER_CROSSING * crossings;
    const symbol = `${crossings}${components > 1 ? superscript(components) : ''}${subscript(order)}`;
    return Object.freeze({
        id: components > 1 ? `link-${crossings}-${components}-${order}` : `knot-${crossings}-${order}`,
        symbol, notation, crossings, components, order, primes: crossings === 0 ? 0 : 1,
        bridges: crossings === 0 ? 1 : bridgesOf(notation, components), vertices, curves: () => curves(vertices),
        crossingList, round: crossingList !== null, chiral: CHIRAL.includes(symbol),
        known: crossings === 0 ? null : CATALOG.find((entry) => entry.symbol === symbol)?.id ?? null,
    });
}

/**
 * Los racionales son justo los de dos puentes. Una suma de ovillos tiene uno por ovillo (Boileau y Zieschang), y cada
 * cuerda necesita al menos uno. Con los demás de estas tablas alcanzan tres (tests/encyclopedia.test.js).
 * @param {string} notation — de Conway
 * @param {number} components
 */
function bridgesOf(notation, components) {
    if (/^\d+$/.test(notation)) return 2;
    const isSum = /^[\d,+-]+$/.test(notation);
    return Math.max(3, components, isSum ? notation.split(',').length : 0);
}
