/**
 * tangles.js — Curvas de nudos y enlaces a partir de la notación de Conway.
 *
 * Un ovillo es un pedazo de diagrama dentro de un rectángulo, con cuatro puntas en las esquinas. «3 1 2» se arma así:
 * tres cruces en fila; se refleja en la diagonal y se le agrega uno al costado; se refleja y se agregan dos. Las comas
 * suman ovillos uno al lado del otro. Al final se unen las dos puntas de arriba, y las dos de abajo.
 */

/** Puntos por cruce. */
const STEPS = 16;
/** Media distancia entre las dos hebras de un cruce, en anchos de cruce. */
const HEIGHT = 0.4;
/** Separación entre ovillos sumados, y de los arcos del cierre. */
const GAP = 0.6;
/** Decimales con que se comparan dos puntas para saber si son la misma. */
const DIGITS = 6;

/**
 * @typedef {Object} Tangle
 * @property {number} width
 * @property {number} height
 * @property {import('../geometry/curves.js').Point[][]} paths — tramos sueltos: se unen donde coinciden sus puntas
 */

/**
 * @param {string} notation — cifras para los racionales («312»), comas para sumar («3,21,-2»); una suma puede terminar
 *   en «+»
 * @returns {import('../geometry/curves.js').Point[][]} una curva por componente
 */
export function conway(notation) {
    const extra = notation.endsWith('+');
    const terms = (extra ? notation.slice(0, -1) : notation).split(',');
    const tangles = terms.length === 1 ? [rational(terms[0])] : terms.map((term) => reflect(rational(term)));
    if (extra) tangles.push(row(1));
    return joinPaths(close(tangles.reduce(add)));
}

/**
 * Un ovillo racional. Con signo menos, su imagen en el espejo.
 * @param {string} term — como «312» o «-2»
 */
function rational(term) {
    const mirrored = term.startsWith('-');
    const tangle = [...term.replace('-', '')].map((digit) => row(Number(digit)))
        .reduce((left, right) => add(reflect(left), right));
    return mirrored ? move(tangle, ([x, y, z]) => [x, y, -z]) : tangle;
}

/**
 * Cruces en fila: dos hebras que se intercambian.
 * @param {number} count
 * @returns {Tangle}
 */
function row(count) {
    const paths = [0, 1].map((start) => Array.from({length: count * STEPS + 1}, (_, k) => {
        const x = k / STEPS, side = start ? 1 : -1;
        // Sube la que va de abajo hacia arriba
        return [x, 0.5 + side * Math.cos(Math.PI * x) / 2, -side * HEIGHT * Math.sin(Math.PI * x)];
    }));
    return {width: count, height: 1, paths};
}

/**
 * Transforma los puntos de un ovillo.
 * @param {Tangle} tangle
 * @param {(point: import('../geometry/curves.js').Point) => import('../geometry/curves.js').Point} change
 * @param {number} [width]
 * @param {number} [height]
 * @returns {Tangle}
 */
function move({paths, ...size}, change, width = size.width, height = size.height) {
    return {width, height, paths: paths.map((path) => path.map(change))};
}

/**
 * Refleja en la diagonal que va de arriba a la izquierda a abajo a la derecha.
 * @param {Tangle} tangle
 */
function reflect(tangle) {
    const {width, height} = tangle;
    return move(tangle, ([x, y, z]) => [height - y, width - x, z], height, width);
}

/**
 * Pone un ovillo a la derecha de otro y une sus puntas.
 * @param {Tangle} left
 * @param {Tangle} right
 * @returns {Tangle}
 */
function add(left, right) {
    const height = Math.max(left.height, right.height), width = left.width + GAP + right.width;
    const [a, b] = [[left, 0], [right, left.width + GAP]].map(([tangle, shift]) => {
        const rise = (height - tangle.height) / 2;
        return {...move(tangle, ([x, y, z]) => [x + shift, y + rise, z]), low: rise, high: rise + tangle.height, shift};
    });
    const end = a.shift + a.width;
    const links = [[a.low, b.low], [a.high, b.high]].map(([from, to]) => bend([end, from, 0], [b.shift, to, 0]));
    // Las puntas de afuera tienen que quedar en las esquinas
    const corners = [
        ...[[a.low, 0], [a.high, height]].filter(([y, to]) => y !== to).map(([y, to]) => [[0, y, 0], [-GAP, to, 0]]),
        ...[[b.low, 0], [b.high, height]].filter(([y, to]) => y !== to)
            .map(([y, to]) => [[width, y, 0], [width + GAP, to, 0]]),
    ].map(([from, to]) => bend(from, to));
    return square({width, height, paths: [...a.paths, ...b.paths, ...links, ...corners]});
}

/**
 * Prolonga las puntas que falten para que las cuatro queden en las esquinas, y lleva el rectángulo al origen.
 * @param {Tangle} tangle — puntas en x = 0 o −GAP, y del otro lado ídem
 * @returns {Tangle}
 */
function square({width, height, paths}) {
    const xs = paths.flat().map(([x]) => x), min = Math.min(...xs), max = Math.max(...xs);
    const ends = new Map();
    for (const path of paths) {
        for (const point of [path[0], path.at(-1)]) ends.set(key(point), ends.has(key(point)) ? null : point);
    }
    const missing = [...ends.values()].filter((point) => point && point[0] !== min && point[0] !== max)
        .map(([x, y, z]) => [[x, y, z], [x < width / 2 ? min : max, y, z]]);
    return move({width, height, paths: [...paths, ...missing]}, ([x, y, z]) => [x - min, y, z], max - min);
}

/**
 * Tramo que sale y llega horizontal.
 * @param {import('../geometry/curves.js').Point} from
 * @param {import('../geometry/curves.js').Point} to
 */
function bend(from, to) {
    return Array.from({length: STEPS + 1}, (_, k) => {
        const u = k / STEPS, eased = u * u * (3 - 2 * u);
        return [from[0] + u * (to[0] - from[0]), from[1] + eased * (to[1] - from[1]),
            from[2] + eased * (to[2] - from[2])];
    });
}

/**
 * Une las dos puntas de arriba con un arco, y las dos de abajo con otro.
 * @param {Tangle} tangle
 */
function close({width, height, paths}) {
    const arc = (y, side) => Array.from({length: 4 * STEPS + 1}, (_, k) => {
        const angle = Math.PI * k / (4 * STEPS), radius = GAP + height / 2;
        // Una elipse que sale y llega vertical, por afuera de todo
        return k === 0 ? [0, y, 0] : k === 4 * STEPS ? [width, y, 0]
            : [width / 2 - (width / 2 + GAP) * Math.cos(angle), y + side * radius * Math.sin(angle), 0];
    });
    return [...paths, arc(height, 1), arc(0, -1)];
}

/**
 * Arma las curvas cerradas uniendo los tramos por sus puntas.
 * @param {import('../geometry/curves.js').Point[][]} paths
 */
function joinPaths(paths) {
    const rest = new Set(paths), curves = [];
    for (const first of paths) {
        if (!rest.delete(first)) continue;
        const curve = [...first];
        while (key(curve.at(-1)) !== key(curve[0])) {
            const end = key(curve.at(-1));
            const next = [...rest].find((path) => key(path[0]) === end || key(path.at(-1)) === end);
            if (!next) throw new Error('Quedó una punta suelta');
            rest.delete(next);
            curve.push(...(key(next[0]) === end ? next : next.toReversed()).slice(1));
        }
        curves.push(curve.slice(0, -1));
    }
    return curves;
}

/**
 * Un punto como texto, para compararlo.
 * @param {import('../geometry/curves.js').Point} point
 */
const key = (point) => point.map((v) => (Math.round(v * 10 ** DIGITS) || 0)).join();
