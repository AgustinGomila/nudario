/**
 * unknotting.js — El desafío de desanudar: llegar al círculo cambiando la menor cantidad de cruces.
 *
 * Con uno que alcance, el mínimo es 1: sin cambios, el nudo no se deshace. Donde hacen falta más, el nudo es tórico, y
 * el mínimo es (p − 1)(q − 1) / 2. Que se llega con esos lo comprueba tests/unknotting.test.js.
 */

/**
 * @typedef {Object} Level
 * @property {string} id — de findEntry()
 * @property {number} minimum — su número de desanudado
 */

/** De más fácil a más difícil: en los de un cambio, cada vez son menos los cruces que sirven. */
export const LEVELS = Object.freeze([
    {id: 'trefoil', minimum: 1},
    {id: 'figureEight', minimum: 1},
    {id: 'threeTwist', minimum: 1},
    {id: 'cinquefoil', minimum: 2},
    {id: 'stevedore', minimum: 1},
    {id: 'sixThree', minimum: 1},
    {id: 'knot-6-2', minimum: 1},
    {id: 'knot-7-6', minimum: 1},
    {id: 'knot-7-1', minimum: 3},
    {id: 'torus34', minimum: 3},
].map(Object.freeze));

/**
 * START: sin ningún cambio. KNOTTED: con cambios, y anudado todavía. MINIMUM y MORE: ya es el círculo, con los cambios
 * justos o con más. JOINED: se unieron hebras, y eso no es desanudar.
 * @enum {string}
 */
export const Progress = Object.freeze({
    START: 'start', KNOTTED: 'knotted', MINIMUM: 'minimum', MORE: 'more', JOINED: 'joined',
});

/**
 * Con qué nudo empezó, y cuántos cruces se le cambiaron.
 * @param {{id: string, changes?: import('../knots/entries.js').KnotChanges}} entry
 */
export const originOf = ({id, changes}) => ({id: changes?.from.id ?? id, count: changes?.count ?? 0});

/**
 * @param {Level} level
 * @param {{id: string, identity?: import('../knots/identify.js').Identity[],
 *   changes?: import('../knots/entries.js').KnotChanges}} entry — el nudo de ese nivel, o el que salió de él
 * @returns {string} Progress
 */
export function progressOf({minimum}, entry) {
    const {count} = originOf(entry);
    if (entry.changes?.joined) return Progress.JOINED;
    if (count === 0) return Progress.START;
    const [{certain, entries}] = entry.identity;
    if (!certain || entries[0]?.crossings !== 0) return Progress.KNOTTED;
    return count <= minimum ? Progress.MINIMUM : Progress.MORE;
}
