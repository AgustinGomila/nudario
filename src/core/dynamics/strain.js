/** strain.js — Cuánto sufre la cuerda: lo que hay que mirar cuando el dibujo hace algo raro, y desde cuánto es raro. */

/** Un doblez más cerrado que esto, en radianes, ya se ve como una punta. */
const SHARP_TURN = 1;

/**
 * Desde cuánto algo es un problema. Están por encima de lo que se llega a ver tirando con fuerza de cualquier cuerda.
 *   longest: el lado más largo; una cuerda gruesa llega a 1,3.
 *   sharp: puntas a la vez; en la mano hay hasta siete.
 *   room: a cuánto se apoyan las hebras, como parte del grosor pedido, con la cuerda suelta. En los enlaces
 *     más apretados del catálogo, la cinta más ancha se queda en 0,78.
 *   movement: lados por paso, con la cuerda sola y sin pulsos.
 */
const LIMITS = Object.freeze({longest: 1.4, sharp: 10, room: 0.7, movement: 0.2});

/**
 * STRETCHED: un lado se estiró. SPIKES: la cuerda se arrugó en puntas. SQUEEZED: hace rato que
 * nadie la toca y sus hebras siguen metidas una en la otra. SHAKING: se sacude sola.
 * BROKEN: el polinomio es otro. INVALID: una posición no es un número.
 * @enum {string}
 */
export const Anomaly = Object.freeze({
    STRETCHED: 'stretched', SPIKES: 'spikes', SQUEEZED: 'squeezed', SHAKING: 'shaking', BROKEN: 'broken',
    INVALID: 'invalid',
});

/**
 * @typedef {Object} Strain
 * @property {number} longest — el lado más largo; en reposo mide 1. NaN: hay una posición que no es un número
 * @property {number} longestAt — el vértice en que empieza
 * @property {number} shortest — el más corto
 * @property {number} sharp — cuántos vértices son una punta
 * @property {number} sharpest — el doblez más cerrado, en radianes
 * @property {number} sharpestAt — en qué vértice
 */

/**
 * @param {import('../knots/knot.js').Knot} knot
 * @returns {Strain}
 */
export function measureStrain({positions: p, next, previous, vertexCount}) {
    const strain = {longest: 0, longestAt: 0, shortest: Infinity, sharp: 0, sharpest: 0, sharpestAt: 0};
    let total = 0;
    for (let i = 0; i < vertexCount; i++) {
        const a = 3 * previous[i], b = 3 * i, c = 3 * next[i];
        const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
        const vx = p[c] - p[b], vy = p[c + 1] - p[b + 1], vz = p[c + 2] - p[b + 2];
        const length = Math.hypot(vx, vy, vz);
        const turn = Math.atan2(Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx),
            ux * vx + uy * vy + uz * vz);
        total += length;
        if (length > strain.longest) {
            strain.longest = length;
            strain.longestAt = i;
        }
        strain.shortest = Math.min(strain.shortest, length);
        if (turn > SHARP_TURN) strain.sharp++;
        if (turn > strain.sharpest) {
            strain.sharpest = turn;
            strain.sharpestAt = i;
        }
    }
    // Un NaN no es más largo que nadie: sin esto pasaría sin ver
    if (!Number.isFinite(total)) strain.longest = NaN;
    return strain;
}

/**
 * Los problemas que se ven en una muestra. BROKEN no está: sale del polinomio, que no se calcula en cada cuadro.
 * @param {Strain & {movement: number, rest: number}} sample
 * @param {Object} moment
 * @param {boolean} moment.loose — hace rato que nadie la toma, ni cambia una opción
 * @param {number} moment.diameter — el grosor pedido
 * @param {boolean} moment.calm — además, no hay pulsos ni nada que la mueva
 * @returns {string[]} Anomaly
 */
export function anomaliesOf({longest, sharp, movement, rest}, {loose, diameter, calm}) {
    if (!Number.isFinite(longest)) return [Anomaly.INVALID];
    return [
        longest > LIMITS.longest && Anomaly.STRETCHED,
        sharp >= LIMITS.sharp && Anomaly.SPIKES,
        loose && rest < LIMITS.room * diameter && Anomaly.SQUEEZED,
        calm && movement > LIMITS.movement && Anomaly.SHAKING,
    ].filter(Boolean);
}
