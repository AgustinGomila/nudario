/** invariants.js — Los invariantes de un nudo, juntos, para clasificarlo. */

import {alexanderOf, knotDeterminant} from './alexander.js';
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
 * @param {Object} known — lo que no se calcula
 * @param {number} known.crossings — la menor cantidad de cruces posible
 * @param {boolean} [known.chiral] — se sabe que no es igual a su espejo, aunque su polinomio de Jones lo permita
 * @param {number} [known.pieces] — en cuántas partes se separa sin cortar nada
 * @returns {Invariants}
 */
export function invariantsOf(knot, {crossings: crossingNumber, chiral = false, pieces = 1}) {
    const {crossings} = simplestView(knot), alexander = alexanderOf(knot, crossings), count = knot.components.length;
    const jones = jonesPolynomial(knot, crossings), linking = linkingNumbers(crossings, count), {coefficients} = jones;
    return {
        alexander, jones, determinant: knotDeterminant(alexander),
        // Círculos sueltos: el polinomio es 0 y no dice nada, pero los une una esfera con un agujero por cada uno
        genus: pieces > 1 && pieces === count ? 0 : genusBound(alexander, count),
        colorings: threeColorings(knot, crossings).length, linking,
        // Kauffman, Murasugi y Thistlethwaite: en uno primo, la extensión del de Jones llega a los cruces solo si es
        // alternante. En una suma se suman las extensiones, y los cruces de los del catálogo: también sirve. Cada parte
        // suelta la agranda en uno
        alternating: coefficients.length - pieces === crossingNumber,
        mirrored: !chiral && isMirrorSymmetric(jones, linking, count),
    };
}

/**
 * Si el polinomio de Jones puede ser el de su imagen en el espejo, donde los exponentes cambian de signo. En un enlace
 * no importa el sentido de las cuerdas: dar vuelta algunas corre los exponentes en −3 veces su número de enlace con las
 * demás.
 * @param {import('./jones.js').Jones} jones
 * @param {number[]} linking — por par de cuerdas, de linkingNumbers()
 * @param {number} componentCount
 */
function isMirrorSymmetric({lowest, coefficients}, linking, componentCount) {
    if (coefficients.some((c, k) => c !== coefficients.at(-1 - k))) return false;
    const pairs = Array.from({length: componentCount}, (_, a) => a).flatMap((a) => (
        Array.from({length: componentCount - a - 1}, (_, k) => [a, a + k + 1])));
    // El menor exponente más el mayor, en mitades
    const ends = 2 * (lowest + coefficients.length - 1);
    // Un bit por cuerda: si se la da vuelta. Con la última quieta alcanza
    return Array.from({length: 2 ** (componentCount - 1)}, (_, turned) => pairs.reduce((sum, [a, b], k) => (
        (turned >> a & 1) === (turned >> b & 1) ? sum : sum + linking[k]), 0)).some((sum) => 6 * sum === ends);
}
