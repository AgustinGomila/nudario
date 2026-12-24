/**
 * catalog.js — Nudos y enlaces de ejemplo.
 *
 * `alexander` son los coeficientes del polinomio de Alexander publicado (de t⁰ en adelante,
 * salvo signo): las pruebas comprueban que cada curva sea de verdad el nudo que dice ser.
 * Los nombres para mostrar están en ui/strings.js.
 */

import {Knot} from './knot.js';
import {brunnianChain, closedBraid, figureEight, lissajous, torus} from './generators.js';

/**
 * @typedef {Object} CatalogEntry
 * @property {string} id
 * @property {string} symbol — notación de Alexander–Briggs / Rolfsen; vacío si no está en esas tablas
 * @property {number} vertices — resolución: crece con la cantidad de cruces
 * @property {() => import('../geometry/curves.js').Point[][]} curves
 * @property {number[]} alexander
 */

/**
 * Giro sobre z de todos los nudos, en radianes. Sin él, los ejes x e y miran a lo largo de un eje
 * de simetría y varios cruces caen en el mismo punto del diagrama.
 */
const TURN = 0.3;
/**
 * Inclinación sobre x, en radianes; no se nota a simple vista. Las trenzas tienen tramos planos: vistos justo
 * de canto se enciman y dan cruces que no existen. Va antes del giro: después no cambiaría la vista desde x.
 */
const TILT = 0.01;

/** @type {readonly CatalogEntry[]} */
export const CATALOG = Object.freeze([
    {id: 'trefoil', symbol: '3₁', vertices: 120, curves: () => torus(2, 3), alexander: [1, -1, 1]},
    {id: 'figureEight', symbol: '4₁', vertices: 140, curves: figureEight, alexander: [1, -3, 1]},
    {id: 'cinquefoil', symbol: '5₁', vertices: 150, curves: () => torus(2, 5), alexander: [1, -1, 1, -1, 1]},
    {
        id: 'threeTwist', symbol: '5₂', vertices: 160,
        curves: () => lissajous([3, 2, 7], [0.7, 0.2, 0]), alexander: [2, -3, 2],
    },
    {
        id: 'stevedore', symbol: '6₁', vertices: 170,
        curves: () => lissajous([3, 2, 5], [1.5, 0.2, 0]), alexander: [2, -5, 2],
    },
    {
        id: 'sixThree', symbol: '6₃', vertices: 170,
        curves: () => closedBraid(3, [-1, 2, 2, -1, -1, 2]), alexander: [1, -3, 5, -3, 1],
    },
    {id: 'torus34', symbol: '8₁₉', vertices: 190, curves: () => torus(3, 4), alexander: [1, -1, 0, 1, 0, -1, 1]},
    {id: 'hopf', symbol: '2²₁', vertices: 110, curves: () => torus(2, 2), alexander: [1, -1]},
    {
        id: 'whitehead', symbol: '5²₁', vertices: 170,
        curves: () => closedBraid(3, [1, -2, 1, -2, -2]), alexander: [1, -3, 3, -1],
    },
    {
        id: 'borromean', symbol: '6³₂', vertices: 180,
        curves: () => closedBraid(3, [1, -2, 1, -2, 1, -2]), alexander: [1, -4, 6, -4, 1],
    },
    {id: 'brunnianChain', symbol: '', vertices: 200, curves: () => brunnianChain(4), alexander: []},
    {
        // Un círculo disfrazado: w·σ₁σ₂·w⁻¹ tiene la misma clausura que σ₁σ₂
        id: 'tangledCircle', symbol: '0₁', vertices: 180,
        curves: () => closedBraid(3, [1, 1, -2, 1, 2, 2, -1, -1]), alexander: [1],
    },
]);

/** @param {string} id @returns {CatalogEntry} */
export function catalogEntry(id) {
    const entry = CATALOG.find((e) => e.id === id);
    if (!entry) throw new Error(`Nudo desconocido: ${id}`);
    return entry;
}

/** @param {Pick<CatalogEntry, 'vertices'|'curves'>} entry — de cualquier origen: alcanza con su curva */
export function buildKnot(entry) {
    const cos = Math.cos(TURN), sin = Math.sin(TURN);
    const cosTilt = Math.cos(TILT), sinTilt = Math.sin(TILT);
    const curves = entry.curves().map((curve) => curve.map(([x, y, z]) => {
        const tilted = cosTilt * y - sinTilt * z;
        return [cos * x - sin * tilted, sin * x + cos * tilted, sinTilt * y + cosTilt * z];
    }));
    return Knot.fromCurves(curves, entry.vertices);
}
