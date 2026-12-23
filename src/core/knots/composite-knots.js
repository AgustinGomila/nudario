/**
 * composite-knots.js — Los nudos compuestos de hasta diez cruces: dos o más primos, atados uno a continuación del otro.
 *
 * Se arman todos a partir de los códigos de los primos. Al sumar importa cuál de las dos imágenes en el espejo se usa:
 * dos tréboles iguales dan un nudo, y uno con su espejo, otro. De cada compuesto y su propia imagen figura uno solo.
 * Los primos que entran acá son alternantes: por eso la suma necesita los cruces de todos juntos, ni uno menos.
 */

import {codedDrawing, codedTopology} from './diagram-code.js';
import {subscript} from './digits.js';
import {liftDrawing} from './drawing.js';
import {BASE_VERTICES, VERTICES_PER_CROSSING} from './encyclopedia.js';

const MOST_CROSSINGS = 10;
/**
 * Códigos de los primos, por cruces y en el orden de las tablas (diagram-code.js). El signo elige la misma imagen que
 * muestra el catálogo.
 */
const CODES = Object.freeze({
    3: ['+bca'], 4: ['+bcda'], 5: ['+cdeab', '+bdeac'], 6: ['+bdfeac', '+bdefac', '+bdeafc'],
    7: ['+defgabc', '+begfadc', '-cefgabd', '-cefgbad', '+begfacd', '+bdfagce', '+bdefagc'],
});
/** Los que son iguales a su imagen en el espejo: da lo mismo sumar una que la otra. */
const MIRRORED = Object.freeze(['4₁', '6₃']);
/** Marca, en el símbolo y en el id, que va la imagen en el espejo de la del catálogo. */
const MIRROR_MARK = '*', MIRROR_ID = 'e';

/**
 * Un primo, como parte de una suma.
 * @typedef {Object} Part
 * @property {number} crossings
 * @property {string} symbol — con MIRROR_MARK si va la imagen en el espejo
 * @property {string} image — el símbolo de su imagen en el espejo
 * @property {string} id
 * @property {string} code — con su signo adelante
 */

/** Por primo: el del catálogo, y su imagen si es distinta. @type {readonly Part[][]} */
const PARTS = Object.freeze(Object.entries(CODES).flatMap(([crossings, codes]) => codes.map((code, k) => {
    const symbol = `${crossings}${subscript(k + 1)}`, id = `${crossings}-${k + 1}`;
    const part = {crossings: Number(crossings), symbol, image: symbol, id, code};
    if (MIRRORED.includes(symbol)) return [part];
    const image = symbol + MIRROR_MARK, opposite = (code.startsWith('+') ? '-' : '+') + code.slice(1);
    return [{...part, image}, {...part, symbol: image, id: id + MIRROR_ID, code: opposite}];
})));

/** @param {Part[]} parts */
const crossingsOf = (parts) => parts.reduce((sum, {crossings}) => sum + crossings, 0);

/** @type {readonly import('./encyclopedia.js').EncyclopediaEntry[]} — por cruces, y después por sus partes */
export const COMPOSITE_KNOTS = Object.freeze(withoutMirrors(sums([], 0, 0))
    .map(createEntry).sort((a, b) => a.crossings - b.crossings));

/**
 * Las sumas que empiezan con estas partes, siempre en el mismo orden para no repetir.
 * @param {Part[]} parts
 * @param {number} first — índice en PARTS del último primo agregado
 * @param {number} version — cuál de sus imágenes se usó
 * @returns {Part[][]}
 */
function sums(parts, first, version) {
    const used = crossingsOf(parts), found = parts.length > 1 ? [parts] : [];
    PARTS.slice(first).forEach((versions, k) => versions.slice(k === 0 ? version : 0).forEach((part, v) => {
        if (used + part.crossings > MOST_CROSSINGS) return;
        found.push(...sums([...parts, part], first + k, k === 0 ? version + v : v));
    }));
    return found;
}

/**
 * De cada suma y su imagen en el espejo, la primera.
 * @param {Part[][]} all
 */
function withoutMirrors(all) {
    const seen = new Set();
    return all.filter((parts) => {
        if (seen.has(parts.map(({image}) => image).sort().join())) return false;
        seen.add(parts.map(({symbol}) => symbol).sort().join());
        return true;
    });
}

/**
 * @param {Part[]} parts
 * @param {number} k — su lugar entre todas
 * @returns {import('./encyclopedia.js').EncyclopediaEntry}
 */
function createEntry(parts, k) {
    const crossings = crossingsOf(parts), code = parts.map((part) => part.code).join('');
    const vertices = BASE_VERTICES + VERTICES_PER_CROSSING * crossings;
    return Object.freeze({
        id: `suma-${parts.map(({id}) => id).join('-')}`, symbol: parts.map(({symbol}) => symbol).join(' + '),
        notation: '', crossings, components: 1, order: k + 1, primes: parts.length,
        // Schubert: al sumar se pierde un puente. Todos los primos de hasta siete cruces tienen dos
        bridges: parts.length + 1, vertices, curves: () => liftDrawing(codedDrawing(code), vertices),
        crossingList: () => codedTopology(code), round: false, chiral: false, known: null,
    });
}
