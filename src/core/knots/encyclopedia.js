/**
 * encyclopedia.js — Los nudos primos de hasta ocho cruces, y los enlaces primos de hasta siete.
 *
 * Cada uno se arma con su notación de Conway, o con una trenza donde ella parte de un poliedro. El orden dentro de cada
 * cantidad de cruces es el de las tablas de Rolfsen. De cada par de imágenes en el espejo figura una sola.
 * Las pruebas comprueban que todos sean distintos, y que ninguno tenga cruces de más.
 */

import {CATALOG} from './catalog.js';
import {closedBraid, torus} from './generators.js';
import {conway} from './tangles.js';

/**
 * @typedef {Object} EncyclopediaEntry
 * @property {string} id — «nudo-8-5» o «enlace-7-2-6»: cruces, cuerdas si es un enlace, y orden
 * @property {string} symbol — notación de Alexander–Briggs / Rolfsen
 * @property {string} notation — de Conway
 * @property {number} crossings — la menor cantidad posible
 * @property {number} components
 * @property {number} order — en su grupo de la tabla
 * @property {number} bridges — máximos que hacen falta, como mínimo, al mirarlo de costado
 * @property {number} vertices — resolución
 * @property {() => import('../geometry/curves.js').Point[][]} curves
 * @property {string|null} known — id en el catálogo, si está
 */

/** Vértices de base, y por cada cruce. */
const BASE_VERTICES = 80, VERTICES_PER_CROSSING = 14;
/** Hebras de las trenzas de BRAIDS. */
const BRAID_STRANDS = 3;

/** Notaciones por cantidad de cuerdas y de cruces, en el orden de las tablas. */
const TABLE = Object.freeze({
    1: {
        3: ['3'], 4: ['22'], 5: ['5', '32'], 6: ['42', '312', '2112'],
        7: ['7', '52', '43', '313', '322', '2212', '21112'],
        8: ['62', '512', '44', '413', '3,3,2', '332', '4112', '2312', '3113', '3,21,2', '3212', '2222', '31112', '22112',
            '21,21,2', '.2.20', '.2.2', '8*', '3,3,-2', '3,21,-2', '21,21,-2'],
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

const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉', SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/** @type {readonly EncyclopediaEntry[]} — por cruces, después por cuerdas y por orden */
export const ENCYCLOPEDIA = Object.freeze([
    createEntry(0, 1, 1, '0', () => torus(1, 0)),
    ...Object.entries(TABLE).flatMap(([components, byCrossings]) => (
        Object.entries(byCrossings).flatMap(([crossings, notations]) => notations.map((notation, k) => (
            createEntry(Number(crossings), Number(components), k + 1, notation, () => curvesOf(notation))))))),
].sort((a, b) => a.crossings - b.crossings || a.components - b.components || a.order - b.order));

/**
 * Busca en el catálogo y en la enciclopedia.
 * @param {string} id
 * @returns {import('./catalog.js').CatalogEntry|EncyclopediaEntry|null}
 */
export function findEntry(id) {
    return CATALOG.find((entry) => entry.id === id) ?? ENCYCLOPEDIA.find((entry) => entry.id === id) ?? null;
}

/** @param {string} notation — de Conway */
function curvesOf(notation) {
    return Object.hasOwn(BRAIDS, notation) ? closedBraid(BRAID_STRANDS, BRAIDS[notation]) : conway(notation);
}

/**
 * @param {number} crossings
 * @param {number} components
 * @param {number} order
 * @param {string} notation — de Conway
 * @param {EncyclopediaEntry['curves']} curves
 * @returns {EncyclopediaEntry}
 */
function createEntry(crossings, components, order, notation, curves) {
    const upper = components > 1 ? SUPERSCRIPTS[components] : '';
    const symbol = `${crossings}${upper}${[...String(order)].map((digit) => SUBSCRIPTS[digit]).join('')}`;
    return Object.freeze({
        id: components > 1 ? `enlace-${crossings}-${components}-${order}` : `nudo-${crossings}-${order}`,
        symbol, notation, crossings, components, order,
        // Los racionales son justo los de dos puentes; con tres ovillos o tres hebras alcanzan tres
        bridges: crossings === 0 ? 1 : /^\d+$/.test(notation) ? 2 : 3,
        vertices: BASE_VERTICES + VERTICES_PER_CROSSING * crossings, curves,
        known: crossings === 0 ? null : CATALOG.find((entry) => entry.symbol === symbol)?.id ?? null,
    });
}
