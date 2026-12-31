/**
 * isfahan-medallion.js — El medallón de la tapa de una caja con cerradura de combinación, de 1200 o 1201.
 *
 * En plata, doce triquetas en los vértices de un panal: seis alrededor del centro, y seis afuera, con dos hojas libres
 * cada una. Dos triquetas vecinas comparten una hoja. En cobre, una estrella de seis puntas: en cada punta la línea
 * sigue por el borde hasta la que viene.
 */

/** Medidas en unidades del cuadro. Del centro a las triquetas de adentro, y a las de afuera. */
const INNER = 150, OUTER = 308;
/** Una hoja: su largo, si termina en punta, y a cuánto del medio va cada hebra. */
const LEAF = 150, HALF_WIDTH = 46;
/** Cuánto se pasa una hebra del centro de la triqueta que cruza. */
const BEYOND = 36;
/** Del centro a las puntas de la estrella. */
const RIM = 470;
/** Vueltas de simetría: triquetas en cada anillo, y puntas de la estrella. */
const FOLDS = 6;
/** Puntos de cada medio arco del borde, y de cada línea de la estrella. */
const ARC_POINTS = 12, LINE_POINTS = 30;
const TURN = 2 * Math.PI;

/** @typedef {import('./drawing.js').PlanePoint} PlanePoint */

/** @param {number} radius @param {number} step — en sextos de vuelta, desde arriba y hacia la derecha */
const at = (radius, step) => {
    const angle = TURN * (step / FOLDS - 1 / 4);
    return [radius * Math.cos(angle), radius * Math.sin(angle)];
};

/**
 * El punto que está a `along` de `from` hacia `to`, corrido hacia la izquierda.
 * @param {PlanePoint} from
 * @param {PlanePoint} to
 * @param {number} along
 * @param {number} [left]
 * @returns {PlanePoint}
 */
function toward([x, y], [toX, toY], along, left = 0) {
    const dx = toX - x, dy = toY - y, length = Math.hypot(dx, dy);
    return [x + (along * dx + left * dy) / length, y + (along * dy - left * dx) / length];
}

/**
 * Las dos cuerdas de plata: el anillo del centro y la que pasa por todas las hojas de afuera. Cada una va siempre por
 * la izquierda de las hojas, y en cada triqueta dobla a la derecha.
 * @returns {PlanePoint[][]} los puntos por donde pasa cada una, alrededor del origen
 */
export function silverRopes() {
    const rings = Array.from({length: FOLDS}, (_, k) => k), places = [], neighbors = [];
    const inner = (k) => (k + FOLDS) % FOLDS, outer = (k) => FOLDS + k, tip = (k, side) => 2 * FOLDS + 2 * k + side;
    for (const k of rings) {
        places[inner(k)] = at(INNER, k);
        const [x, y] = places[outer(k)] = at(OUTER, k);
        for (const side of [0, 1]) {
            const [dx, dy] = at(LEAF, k + 2 * side - 1);
            places[tip(k, side)] = [x + dx, y + dy];
            neighbors[tip(k, side)] = [outer(k)];
        }
        // En el sentido de las agujas del reloj
        neighbors[inner(k)] = [outer(k), inner(k + 1), inner(k - 1)];
        neighbors[outer(k)] = [tip(k, 1), inner(k), tip(k, 0)];
    }
    const rope = (start, second) => {
        const points = [];
        let from = start, to = second;
        do {
            const a = places[from], b = places[to], around = neighbors[to];
            points.push(toward(a, b, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, HALF_WIDTH));
            if (around.length === 1) {
                points.push(b);
                [from, to] = [to, from];
                continue;
            }
            const came = around.indexOf(from), left = around[(came + 1) % 3], right = around[(came + 2) % 3];
            points.push(toward(b, places[left], BEYOND));
            [from, to] = [to, right];
        } while (from !== start || to !== second);
        return points;
    };
    return [rope(inner(0), inner(1)), rope(inner(0), outer(0))];
}

/**
 * Las tres cuerdas de cobre. Cada una hace un arco del borde, una línea de la estrella, y otra vez lo mismo enfrente.
 * Empiezan en el medio de un arco: ahí no hay ningún cruce.
 * @returns {PlanePoint[][]} curvas cerradas alrededor del origen, con las esquinas sin redondear
 */
export function copperRopes() {
    const arc = (from) => Array.from({length: ARC_POINTS}, (_, i) => at(RIM, from + i / ARC_POINTS / 2));
    return [0, 1, 2].map((first) => [first, first + FOLDS / 2].flatMap((k) => {
        const [a, b] = [at(RIM, k + 1), at(RIM, k + 3)];
        const line = Array.from({length: LINE_POINTS}, (_, i) => (
            [0, 1].map((c) => a[c] + (b[c] - a[c]) * i / LINE_POINTS)));
        return [...arc(k + 1 / 2), ...line, ...arc(k + 3)];
    }));
}
