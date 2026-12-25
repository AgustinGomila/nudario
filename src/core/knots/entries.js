/**
 * entries.js — Busca un nudo por su id, sea del catálogo, de la enciclopedia, dibujado a mano, de una trama céltica o
 * de una trenza.
 */

import {alexanderOf} from '../topology/alexander.js';
import {findCrossings, FRONT} from '../topology/crossings.js';
import {jonesPolynomial} from '../topology/jones.js';
import {braidCurves, braidCycles, braidId, braidTopology, readBraid} from './braid.js';
import {buildKnot, CATALOG} from './catalog.js';
import {celticDrawing, celticId, readCeltic} from './celtic.js';
import {COMPOSITE_KNOTS} from './composite-knots.js';
import {drawingId, liftDrawing, readDrawing, topologyOf} from './drawing.js';
import {BASE_VERTICES, ENCYCLOPEDIA, VERTICES_PER_CROSSING} from './encyclopedia.js';
import {identify} from './identify.js';
import {TORUS_KNOTS} from './torus-knots.js';
import {UNLINKS} from './unlinks.js';

/**
 * @typedef {Object} DrawnEntry
 * @property {string} id
 * @property {string} symbol — el del nudo que es, si es seguro; si no, vacío
 * @property {import('./drawing.js').Drawing} [drawing] — si es a mano, para seguirlo
 * @property {import('./celtic.js').CelticPattern} [pattern] — si es una trama, para seguirla
 * @property {import('./braid.js').Braid} [braid] — si es una trenza cerrada
 * @property {import('./identify.js').Identity[]} identity — qué es cada pieza
 * @property {number} vertices — resolución
 * @property {() => import('../geometry/curves.js').Point[][]} curves
 */

/**
 * Un nudo que salió de otro cambiando cruces, uniendo sus hebras o quitando cuerdas.
 * @typedef {DrawnEntry & {changes: KnotChanges}} ChangedEntry
 */

/**
 * @typedef {Object} KnotChanges
 * @property {NonNullable<ReturnType<typeof findEntry>>} from — con cuál empezó
 * @property {number} count — cuántos cruces se cambiaron
 * @property {number} joined — en cuántos se unieron las hebras
 * @property {number} removed — cuántas cuerdas se quitaron
 */

/** Con hebras muy juntas hacen falta más vértices: se prueba con estos múltiplos. */
const RESOLUTIONS = Object.freeze([1, 1.5, 2.2]);

/**
 * El último dibujo armado. Al mostrarlo se lo pide varias veces seguidas (la ventana, la dirección, la sesión), y
 * armarlo y comprobarlo lleva unos milisegundos.
 * @type {DrawnEntry|null}
 */
let lastDrawn = null;

/**
 * @param {string} id
 * @returns {import('./catalog.js').CatalogEntry|import('./encyclopedia.js').EncyclopediaEntry
 *   |import('./torus-knots.js').TorusEntry|DrawnEntry|null}
 */
export function findEntry(id) {
    const lists = [CATALOG, ENCYCLOPEDIA, COMPOSITE_KNOTS, TORUS_KNOTS, UNLINKS];
    const known = lists.flat().find((entry) => entry.id === id);
    if (known) return known;
    if (lastDrawn?.id === id) return lastDrawn;
    const pattern = readCeltic(id), braid = readBraid(id), drawing = readDrawing(id);
    if (braid) return braidEntry(braid);
    return pattern ? celticEntry(pattern) : drawing && drawnEntry(drawing);
}

/**
 * Con cuántos cruces, como mínimo, se puede dibujar un nudo.
 * @param {{symbol: string, crossings?: number, identity?: import('./identify.js').Identity[]}} entry — de findEntry()
 * @returns {number|null} null si no se sabe
 */
export function minimumCrossings(entry) {
    if (entry.crossings !== undefined) return entry.crossings;
    if (entry.identity) {
        const [{certain, entries}] = entry.identity;
        return entry.identity.length === 1 && certain
            ? entries.reduce((sum, {crossings}) => sum + crossings, 0) : null;
    }
    // Los del panel están también en la enciclopedia, con el mismo símbolo
    return ENCYCLOPEDIA.find(({symbol}) => symbol === entry.symbol)?.crossings ?? null;
}

/**
 * Un dibujo como nudo para la app.
 * @param {import('./drawing.js').Drawing} drawing
 * @returns {DrawnEntry|null} null si las hebras están tan juntas que la cuerda no sale igual al dibujo
 */
export function drawnEntry(drawing) {
    return raise(drawingId(drawing), planOf(drawing), {drawing});
}

/**
 * Una trama céltica como nudo para la app.
 * @param {import('./celtic.js').CelticPattern} pattern
 * @returns {DrawnEntry|null} como en drawnEntry()
 */
export function celticEntry(pattern) {
    return raise(celticId(pattern), planOf(celticDrawing(pattern)), {pattern});
}

/**
 * Una trenza cerrada como nudo para la app.
 * @param {import('./braid.js').Braid} braid — con algún cruce
 * @returns {DrawnEntry|null} como en drawnEntry()
 */
export function braidEntry(braid) {
    const plan = {
        count: braidCycles(braid).length, crossings: braidTopology(braid), curves: () => braidCurves(braid),
    };
    return raise(braidId(braid), plan, {braid});
}

/**
 * Lo que hace falta para armar un nudo en 3D, y comprobar que salió ese.
 * @typedef {Object} Plan
 * @property {number} count — de cuerdas
 * @property {import('../topology/crossings.js').Crossing[]} crossings — visto de frente
 * @property {(vertices: number) => import('../geometry/curves.js').Point[][]} curves
 */

/** @param {import('./drawing.js').Drawing} drawing @returns {Plan} */
const planOf = (drawing) => ({
    count: drawing.curves.length, crossings: topologyOf(drawing), curves: (vertices) => liftDrawing(drawing, vertices),
});

/**
 * Pasa un diagrama a 3D y comprueba que siga siendo el mismo nudo.
 * @param {string} id
 * @param {Plan} plan
 * @param {Pick<DrawnEntry, 'drawing'|'pattern'|'braid'>} source — de dónde salió
 * @returns {DrawnEntry|null}
 */
function raise(id, {count, crossings, curves}, source) {
    if (lastDrawn?.id === id) return lastDrawn;
    const knot = {components: Array.from({length: count})};
    const alexander = alexanderOf(knot, crossings).join(), jones = jonesPolynomial(knot, crossings);
    for (const resolution of RESOLUTIONS) {
        const vertices = Math.round(resolution * (BASE_VERTICES + VERTICES_PER_CROSSING * crossings.length));
        const entry = {id, symbol: '', ...source, vertices, curves: () => curves(vertices)};
        const built = buildKnot(entry), seen = findCrossings(built, FRONT);
        // Al repartir los vértices las curvas se corren un poco: tiene que seguir siendo el mismo
        if (seen.length === crossings.length && alexanderOf(built, seen).join() === alexander
            && sameJones(jonesPolynomial(built, seen), jones)) {
            const identity = identify(count, crossings), [{certain, entries}] = identity;
            const symbol = identity.length === 1 && certain ? entries.map((known) => known.symbol).join(' + ') : '';
            lastDrawn = Object.freeze({...entry, symbol, identity});
            return lastDrawn;
        }
    }
    return null;
}

/**
 * @param {import('../topology/jones.js').Jones} a
 * @param {import('../topology/jones.js').Jones} b
 */
const sameJones = (a, b) => a.lowest === b.lowest && a.coefficients.join() === b.coefficients.join();
