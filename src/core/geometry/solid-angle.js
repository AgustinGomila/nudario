/**
 * solid-angle.js — Ángulo sólido con el que se ve una curva cerrada desde cada punto del espacio.
 *
 * Al dar una vuelta alrededor de la cuerda crece 4π, así que está definido salvo múltiplos de 4π. Por
 * eso se maneja la mitad, como un punto del círculo: (cos ω/2, sen ω/2) no tiene saltos.
 */

/** Cada cuántos lados se evita que el producto desborde. */
const RESCALE_EVERY = 32;

export class SolidAngle {
    /**
     * @param {import('../knots/knot.js').Knot} knot — se copia: puede seguir moviéndose
     * @param {number} [tolerance] — cuánto puede apartarse la cuerda al unir lados casi alineados; 0: no se unen
     */
    constructor({positions, components}, tolerance = 0) {
        /** Cada curva con su primer punto repetido al final. */
        this._curves = components.map(({start, count}) => {
            const curve = new Float64Array(3 * (count + 1));
            curve.set(positions.subarray(3 * start, 3 * (start + count)));
            curve.set(positions.subarray(3 * start, 3 * start + 3), 3 * count);
            return tolerance > 0 ? simplified(curve, tolerance) : curve;
        });
    }

    /**
     * Media vuelta por cada 2π de ángulo sólido.
     * @param {number} x @param {number} y @param {number} z
     * @param {Float64Array} out — recibe coseno y seno en out[o], out[o + 1]
     * @param {number} [o]
     */
    half(x, y, z, out, o = 0) {
        // Cada lado, con la dirección +z, forma un triángulo. Los medios ángulos se suman multiplicando
        // complejos: no hace falta ningún arco tangente
        let re = 1, im = 0;
        for (const curve of this._curves) {
            let ax = curve[0] - x, ay = curve[1] - y, az = curve[2] - z, a = Math.sqrt(ax * ax + ay * ay + az * az);
            for (let i = 3, k = 1; i < curve.length; i += 3, k++) {
                const bx = curve[i] - x, by = curve[i + 1] - y, bz = curve[i + 2] - z;
                const b = Math.sqrt(bx * bx + by * by + bz * bz);
                const c = a * b + ax * bx + ay * by + az * bz + b * az + a * bz, s = ax * by - ay * bx;
                const next = re * c - im * s;
                im = re * s + im * c;
                re = next;
                if (k % RESCALE_EVERY === 0) {
                    const scale = 1 / (Math.abs(re) + Math.abs(im));
                    re *= scale;
                    im *= scale;
                }
                ax = bx;
                ay = by;
                az = bz;
                a = b;
            }
            const scale = 1 / Math.sqrt(re * re + im * im);
            re *= scale;
            im *= scale;
        }
        out[o] = re;
        out[o + 1] = im;
    }

    /**
     * Lo mismo, y además hacia dónde crece ω y cuánto: el campo magnético de una corriente por la curva.
     * @param {number} x @param {number} y @param {number} z
     * @param {Float64Array} out — recibe coseno, seno y el gradiente xyz
     */
    halfAndGradient(x, y, z, out) {
        let re = 1, im = 0, gx = 0, gy = 0, gz = 0;
        for (const curve of this._curves) {
            let ax = curve[0] - x, ay = curve[1] - y, az = curve[2] - z, a = Math.sqrt(ax * ax + ay * ay + az * az);
            for (let i = 3, k = 1; i < curve.length; i += 3, k++) {
                const bx = curve[i] - x, by = curve[i + 1] - y, bz = curve[i + 2] - z;
                const b = Math.sqrt(bx * bx + by * by + bz * bz), ab = a * b, m = ab + ax * bx + ay * by + az * bz;
                const c = m + b * az + a * bz, s = ax * by - ay * bx, f = (a + b) / (ab * m);
                gx += f * (ay * bz - az * by);
                gy += f * (az * bx - ax * bz);
                gz += f * s;
                const next = re * c - im * s;
                im = re * s + im * c;
                re = next;
                if (k % RESCALE_EVERY === 0) {
                    const scale = 1 / (Math.abs(re) + Math.abs(im));
                    re *= scale;
                    im *= scale;
                }
                ax = bx;
                ay = by;
                az = bz;
                a = b;
            }
            const scale = 1 / Math.sqrt(re * re + im * im);
            re *= scale;
            im *= scale;
        }
        out[0] = re;
        out[1] = im;
        out[2] = gx;
        out[3] = gy;
        out[4] = gz;
    }
}

/**
 * La misma curva sin los vértices que se apartan poco de la recta entre los que quedan.
 * @param {Float64Array} p — xyz de cada punto, con el primero repetido al final
 * @param {number} tolerance — cuánto puede apartarse un vértice que se quita
 */
function simplified(p, tolerance) {
    const kept = [p[0], p[1], p[2]], last = p.length / 3 - 1;
    for (let from = 0; from < last;) {
        let to = from + 1;
        while (to < last && fits(p, from, to + 1, tolerance)) to++;
        kept.push(p[3 * to], p[3 * to + 1], p[3 * to + 2]);
        from = to;
    }
    return Float64Array.from(kept);
}

/**
 * Si los puntos intermedios están cerca de la recta entre dos puntos.
 * @param {Float64Array} p — xyz de cada punto
 * @param {number} from — índice del primero
 * @param {number} to — índice del último
 * @param {number} tolerance — distancia máxima a la recta
 */
function fits(p, from, to, tolerance) {
    const a = 3 * from, b = 3 * to, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2];
    const square = x * x + y * y + z * z;
    for (let i = a + 3; i < b; i += 3) {
        const u = p[i] - p[a], v = p[i + 1] - p[a + 1], w = p[i + 2] - p[a + 2], along = u * x + v * y + w * z;
        if (u * u + v * v + w * w - along * along / square > tolerance * tolerance) return false;
    }
    return true;
}
