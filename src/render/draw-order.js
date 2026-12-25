/** draw-order.js — En qué orden dibujar lo translúcido: cada pieza se pinta sobre las que tiene detrás. */

/** Para ordenar las piezas: juntos ocupan los 53 bits de un número entero exacto. */
const MAX_BITS = 2 ** 32 - 1, MAX_PIECES = 2 ** 21;

/**
 * Las piezas de la más lejana a la más cercana.
 * @param {Float32Array} distance — de cada una al ojo, o su cuadrado
 * @returns {Uint32Array} sus números
 */
export function farthestOrder(distance) {
    // Los bits de un float positivo, leídos como entero, van en el mismo orden que él. Con la pieza en las cifras de
    // abajo queda un solo número por pieza, y ordenar números es mucho más rápido que comparar de a dos
    const bits = new Uint32Array(distance.buffer);
    const keys = Float64Array.from(bits, (v, i) => (MAX_BITS - v) * MAX_PIECES + i).sort();
    return Uint32Array.from(keys, (key) => key % MAX_PIECES);
}
