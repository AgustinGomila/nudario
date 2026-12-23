/** invariants.js — Los invariantes de un nudo, juntos, para clasificarlo. */

import {alexanderPolynomial, knotDeterminant} from './alexander.js';
import {threeColorings} from './coloring.js';
import {linkingNumbers, simplestView} from './crossings.js';
import {jonesPolynomial} from './jones.js';
import {genusBound} from './seifert-surface.js';

/**
 * @typedef {Object} Invariants
 * @property {number[]} alexander — coeficientes desde t⁰
 * @property {import('./jones.js').Jones} jones
 * @property {number} determinant
 * @property {number|null} genus — la cota que da el polinomio de Alexander
 * @property {number} colorings — con tres colores, contando los de uno solo
 * @property {number[]} linking — por par de cuerdas
 * @property {boolean} alternating
 * @property {boolean} mirrored — el polinomio de Jones no lo distingue de su imagen en el espejo
 */

/**
 * @param {import('../knots/knot.js').Knot} knot
 * @param {number} crossingNumber — la menor cantidad de cruces posible
 * @returns {Invariants}
 */
export function invariantsOf(knot, crossingNumber) {
    const {crossings} = simplestView(knot), alexander = alexanderPolynomial(knot);
    const jones = jonesPolynomial(knot, crossings);
    const {coefficients} = jones;
    return {
        alexander, jones, determinant: knotDeterminant(alexander), genus: genusBound(alexander, knot.components.length),
        colorings: threeColorings(knot, crossings).length, linking: linkingNumbers(crossings, knot.components.length),
        // Kauffman, Murasugi y Thistlethwaite: en uno primo, la extensión del de Jones llega a los cruces solo si es
        // alternante
        alternating: coefficients.length - 1 === crossingNumber,
        // En el espejo los exponentes cambian de signo. El corrimiento depende del sentido de las cuerdas de un enlace
        mirrored: coefficients.every((c, k) => c === coefficients.at(-1 - k)),
    };
}
