/**
 * old-addresses.js — Las direcciones de cuando las páginas, sus secciones y los nudos tenían nombres en español.
 *
 * Hay enlaces compartidos con ellas: `#nudo-8-5`, `#teoria/colores`, `teoria.html#colores`. El simulador traduce las
 * suyas al abrirlas (`Navigation`), y las de las otras páginas pasan por 404.html. Acá no se agregan nombres nuevos.
 */

/** Por nombre viejo, el OverlayPage de ahora. */
const PAGES = new Map(Object.entries({
    enciclopedia: 'encyclopedia', 'nudos-practicos': 'practical-knots', juego: 'game', teoria: 'theory',
}));

/** Por id viejo de una sección de la teoría, el de ahora. */
const SECTIONS = new Map(Object.entries({
    nudo: 'knot', diagramas: 'diagrams', colores: 'colors', enlace: 'linking', brunnianos: 'brunnian',
    quiralidad: 'chirality', alternancia: 'alternation', arcos: 'arcs', trenzas: 'braids', cuatro: 'four',
    relajacion: 'relaxation', medidas: 'measures', cintas: 'ribbons', cambiar: 'changing', clasificar: 'classifying',
    identificar: 'identifying', celticos: 'celtic', friccion: 'friction', tabla: 'table', lecturas: 'reading',
}));

/** Por comienzo viejo del id de un nudo, el de ahora. */
const KNOTS = new Map(Object.entries({
    nudo: 'knot', enlace: 'link', suma: 'sum', toro: 'torus', dibujo: 'drawing', trenza: 'braid',
    'celtico-panel': 'celtic-panel', 'celtico-rueda': 'celtic-wheel',
}));
const KNOT = new RegExp(`^(${[...KNOTS.keys()].join('|')})(?=-)`);

const EXTENSION = '.html';

/**
 * El id de ahora de un nudo.
 * @param {string} id — viejo o nuevo
 */
export const currentKnotId = (id) => id.replace(KNOT, (start) => KNOTS.get(start));

/**
 * La dirección de ahora dentro del simulador.
 * @param {string} hash — vieja o nueva, con su `#`, o vacía
 */
export function currentHash(hash) {
    const [name, section] = hash.slice(1).split('/');
    const page = PAGES.get(name);
    if (page) return `#${page}${section ? `/${SECTIONS.get(section) ?? section}` : ''}`;
    return hash && `#${currentKnotId(hash.slice(1))}`;
}

/**
 * A dónde se mudó una página.
 * @param {string} file — el nombre del archivo, con o sin extensión
 * @param {string} hash — la sección, con su `#`, o vacío
 * @returns {string|null} archivo y sección; null si no es de las que cambiaron de nombre
 */
export function movedPage(file, hash) {
    const page = PAGES.get(file.replace(EXTENSION, '')), section = hash.slice(1);
    return page ? page + EXTENSION + (section && `#${SECTIONS.get(section) ?? section}`) : null;
}
