/**
 * segments.js — Distancia entre segmentos, en tres y en cuatro dimensiones.
 *
 * Los puntos se pasan como un array plano (xyz o xyzw) y el índice del vértice: la relajación llama a
 * esto miles de veces por cuadro y no puede crear objetos.
 */

/** Dos lados se toman por paralelos si el cuadrado del seno de su ángulo no pasa de esto. */
const PARALLEL = 1e-12;

/**
 * Lleva un número al intervalo 0..1.
 * @param {number} v
 */
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Lo que devuelve closestPoints: un solo array, para no crear uno por llamada. */
const closest = new Float64Array(2);

/**
 * Deja en `closest` los lugares 0..1 de los puntos más cercanos de dos segmentos, en cualquier dimensión.
 * Método de Ericson (Real-Time Collision Detection, 5.1.9): minimiza sobre las dos rectas y
 * recorta cada parámetro a [0, 1].
 * @param {number} uu — u · u, con u el primer segmento
 * @param {number} vv — v · v, con v el segundo
 * @param {number} uv
 * @param {number} uw — con w del comienzo del segundo al del primero
 * @param {number} vw
 */
function closestPoints(uu, vv, uv, uw, vw) {
    let s = 0, t = 0;
    if (uu === 0 || vv === 0) {
        // Algún segmento es un punto
        if (vv > 0) t = clamp01(vw / vv);
        else if (uu > 0) s = clamp01(-uw / uu);
    } else {
        const det = uu * vv - uv * uv;
        // Paralelos (det ≈ 0): cualquier s sirve, el recorte de t hace el resto
        s = det > PARALLEL * uu * vv ? clamp01((uv * vw - uw * vv) / det) : 0;
        t = (uv * s + vw) / vv;
        if (t < 0) {
            t = 0;
            s = clamp01(-uw / uu);
        } else if (t > 1) {
            t = 1;
            s = clamp01((uv - uw) / uu);
        }
    }
    closest[0] = s;
    closest[1] = t;
}

/**
 * Distancia mínima entre los segmentos p[a]–p[b] y p[c]–p[d].
 * @param {Float64Array} p — xyz por vértice
 * @param {number} a
 * @param {number} b
 * @param {number} c
 * @param {number} d
 * @param {Float64Array|null} [contact] — si se pasa, recibe [s, t, wx, wy, wz]: la posición
 *   0..1 de los puntos más cercanos en cada segmento y el vector del segundo al primero
 * @returns {number}
 */
export function segmentDistance(p, a, b, c, d, contact = null) {
    const ax = p[3 * a], ay = p[3 * a + 1], az = p[3 * a + 2];
    const cx = p[3 * c], cy = p[3 * c + 1], cz = p[3 * c + 2];
    const ux = p[3 * b] - ax, uy = p[3 * b + 1] - ay, uz = p[3 * b + 2] - az;
    const vx = p[3 * d] - cx, vy = p[3 * d + 1] - cy, vz = p[3 * d + 2] - cz;
    const wx = ax - cx, wy = ay - cy, wz = az - cz;
    closestPoints(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, ux * vx + uy * vy + uz * vz,
        ux * wx + uy * wy + uz * wz, vx * wx + vy * wy + vz * wz);
    const s = closest[0], t = closest[1];
    const dx = wx + s * ux - t * vx, dy = wy + s * uy - t * vy, dz = wz + s * uz - t * vz;
    if (contact !== null) {
        contact[0] = s;
        contact[1] = t;
        contact[2] = dx;
        contact[3] = dy;
        contact[4] = dz;
    }
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Lo mismo en cuatro dimensiones.
 * @param {Float64Array} q — xyzw por vértice
 * @param {number} a
 * @param {number} b
 * @param {number} c
 * @param {number} d
 * @param {Float64Array} contact — recibe [s, t, wx, wy, wz, ww]
 * @returns {number}
 */
export function segmentDistance4(q, a, b, c, d, contact) {
    let uu = 0, vv = 0, uv = 0, uw = 0, vw = 0;
    for (let k = 0; k < 4; k++) {
        const u = q[4 * b + k] - q[4 * a + k], v = q[4 * d + k] - q[4 * c + k], w = q[4 * a + k] - q[4 * c + k];
        uu += u * u;
        vv += v * v;
        uv += u * v;
        uw += u * w;
        vw += v * w;
    }
    closestPoints(uu, vv, uv, uw, vw);
    const s = contact[0] = closest[0], t = contact[1] = closest[1];
    let square = 0;
    for (let k = 0; k < 4; k++) {
        const first = q[4 * a + k] + s * (q[4 * b + k] - q[4 * a + k]);
        const apart = first - q[4 * c + k] - t * (q[4 * d + k] - q[4 * c + k]);
        contact[2 + k] = apart;
        square += apart * apart;
    }
    return Math.sqrt(square);
}
