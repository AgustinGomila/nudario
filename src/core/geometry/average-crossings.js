/** average-crossings.js — Cuántos cruces se ven, en promedio, mirando la cuerda desde todas las direcciones. */

/** Por debajo de este largo un producto vectorial es ruido: los lados son paralelos o están alineados. */
const TINY = 1e-12;

/**
 * Dos lados se cruzan a la vista desde las direcciones que llenan una zona de la esfera, y desde las opuestas. El
 * promedio es la suma de esas zonas sobre todos los pares de lados: da exacto, sin probar direcciones.
 * @param {import('../knots/knot.js').Knot} knot
 */
export function averageCrossings({positions: p, vertexCount, next}) {
    let total = 0;
    for (let i = 0; i < vertexCount; i++) {
        for (let j = i + 1; j < vertexCount; j++) {
            // Dos lados seguidos se tocan en un vértice: no se cruzan desde ningún lado
            if (next[i] !== j && next[j] !== i) {
                total += Math.abs(seenArea(p, 3 * i, 3 * next[i], 3 * j, 3 * next[j]));
            }
        }
    }
    return total / (2 * Math.PI);
}

/**
 * Área, en la esfera, de las direcciones que van de un punto del lado ab a uno del lado cd: un cuadrilátero con un
 * vértice por cada par de puntas. Lleva el signo del cruce que se ve desde ahí.
 * @param {Float64Array} p — xyz por vértice
 * @param {number} a @param {number} b @param {number} c @param {number} d — dónde empieza cada punta en `p`
 */
export function seenArea(p, a, b, c, d) {
    const acx = p[c] - p[a], acy = p[c + 1] - p[a + 1], acz = p[c + 2] - p[a + 2];
    const adx = p[d] - p[a], ady = p[d + 1] - p[a + 1], adz = p[d + 2] - p[a + 2];
    const bcx = p[c] - p[b], bcy = p[c + 1] - p[b + 1], bcz = p[c + 2] - p[b + 2];
    const bdx = p[d] - p[b], bdy = p[d + 1] - p[b + 1], bdz = p[d + 2] - p[b + 2];
    // Partido en dos triángulos, cada uno con el ángulo sólido de Van Oosterom y Strackee
    return triangleArea(acx, acy, acz, bdx, bdy, bdz, adx, ady, adz)
        + triangleArea(acx, acy, acz, bcx, bcy, bcz, bdx, bdy, bdz);
}

/**
 * Ángulo sólido con signo del triángulo de tres direcciones.
 * @param {number} ax @param {number} ay @param {number} az
 * @param {number} bx @param {number} by @param {number} bz
 * @param {number} cx @param {number} cy @param {number} cz
 */
function triangleArea(ax, ay, az, bx, by, bz, cx, cy, cz) {
    const volume = ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    if (Math.abs(volume) < TINY) return 0;
    const a = Math.sqrt(ax * ax + ay * ay + az * az), b = Math.sqrt(bx * bx + by * by + bz * bz);
    const c = Math.sqrt(cx * cx + cy * cy + cz * cz);
    return 2 * Math.atan2(volume, a * b * c + (ax * bx + ay * by + az * bz) * c
        + (ax * cx + ay * cy + az * cz) * b + (bx * cx + by * cy + bz * cz) * a);
}
