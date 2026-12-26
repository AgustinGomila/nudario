/** superpose.js — Llevar una curva cerrada sobre otra, sin deformarla, para ver si son la misma. */

/** Vueltas para encontrar el mejor giro: con curvas parecidas alcanzan muchas menos. */
const POWER_ROUNDS = 60;
/** Cuaternión para empezar a buscar: cualquiera sirve, si no es perpendicular a la respuesta. */
const ANY_TURN = Object.freeze([0.8, 0.5, 0.3, 0.1]);

/**
 * Cómo poner una curva sobre otra: el vértice i de la segunda va con el `shift + step · i` de la primera.
 * @typedef {Object} Superposition
 * @property {1|-1} step — −1: se recorren en sentidos opuestos
 * @property {number} shift
 * @property {number[]} axis — unitario, del giro que lleva la primera sobre la segunda
 * @property {number} angle — radianes, 0..2π
 * @property {number} distance — lo que queda entre las dos, como promedio cuadrático
 */

/**
 * La mejor de todas, sin espejar. Prueba cada vértice como comienzo, en los dos sentidos.
 * @param {Float64Array} from — xyz de cada vértice, con el centro en el origen
 * @param {Float64Array} to — ídem, la misma cantidad
 * @returns {Superposition}
 */
export function superpose(from, to) {
    const count = to.length / 3, squares = [from, to].flatMap((p) => [...p]).reduce((sum, v) => sum + v * v, 0);
    let best = null;
    for (const step of [1, -1]) {
        for (let shift = 0; shift < count; shift++) {
            const turn = bestTurn(from, reindex(to, step, shift));
            const distance = Math.sqrt(Math.max(0, squares - 2 * turn.overlap) / count);
            if (!best || distance < best.distance) best = {step, shift, axis: turn.axis, angle: turn.angle, distance};
        }
    }
    // Se buscó el vértice de la segunda para cada uno de la primera: es la cuenta al revés
    const {step, shift} = best;
    return {...best, shift: step === 1 ? (count - shift) % count : shift};
}

/**
 * Los mismos vértices, empezando por otro.
 * @param {Float64Array} positions — xyz de cada uno, de una curva cerrada
 * @param {1|-1} step
 * @param {number} shift — el que pasa a ser el primero
 */
export function reindex(positions, step, shift) {
    const count = positions.length / 3;
    return positions.map((_, k) => {
        const vertex = Math.floor(k / 3);
        return positions[3 * ((shift + step * vertex + count) % count) + k % 3];
    });
}

/**
 * El giro que más acerca unos puntos a otros (Horn): el cuaternión que es autovector del mayor autovalor de una matriz.
 * @param {Float64Array} from
 * @param {Float64Array} to
 * @param {readonly number[]} [first] — cuaternión por el que empieza. Con [1, 0, 0, 0], si nada giró da justo 0
 * @returns {{axis: number[], angle: number, overlap: number}} `overlap`: suma de los productos escalares, ya girados
 */
export function bestTurn(from, to, first = ANY_TURN) {
    let xx = 0, xy = 0, xz = 0, yx = 0, yy = 0, yz = 0, zx = 0, zy = 0, zz = 0;
    for (let i = 0; i < from.length; i += 3) {
        const x = from[i], y = from[i + 1], z = from[i + 2], u = to[i], v = to[i + 1], w = to[i + 2];
        xx += x * u;
        xy += x * v;
        xz += x * w;
        yx += y * u;
        yy += y * v;
        yz += y * w;
        zx += z * u;
        zy += z * v;
        zz += z * w;
    }
    const matrix = [
        [xx + yy + zz, yz - zy, zx - xz, xy - yx], [yz - zy, xx - yy - zz, xy + yx, zx + xz],
        [zx - xz, xy + yx, yy - xx - zz, yz + zy], [xy - yx, zx + xz, yz + zy, zz - xx - yy],
    ];
    // Corridos para que el mayor sea también el de mayor módulo
    const offset = Math.max(...matrix.map((row) => row.reduce((sum, v) => sum + Math.abs(v), 0)));
    let quaternion = [...first], value = 0;
    for (let k = 0; k < POWER_ROUNDS; k++) {
        const image = matrix.map((row, i) => (
            row.reduce((sum, v, j) => sum + v * quaternion[j], offset * quaternion[i])));
        value = Math.hypot(...image);
        quaternion = image.map((v) => v / value);
    }
    const [w, ...axis] = quaternion, sine = Math.hypot(...axis);
    return {
        axis: sine > 0 ? axis.map((v) => v / sine) : [0, 0, 1], angle: 2 * Math.atan2(sine, w), overlap: value - offset,
    };
}
