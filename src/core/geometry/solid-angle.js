/**
 * solid-angle.js — Ángulo sólido con el que se ve una curva cerrada desde cada punto del espacio.
 *
 * Al dar una vuelta alrededor de la cuerda crece 4π, así que está definido salvo múltiplos de 4π. Por
 * eso se maneja la mitad, como un punto del círculo: (cos ω/2, sen ω/2) no tiene saltos.
 */

/** Cada cuántos lados se evita que el producto desborde. */
const RESCALE_EVERY = 32;

export class SolidAngle {
    /** @param {import('../knots/knot.js').Knot} knot — se copia: puede seguir moviéndose */
    constructor({positions, components}) {
        /** Cada curva con su primer punto repetido al final. */
        this._curves = components.map(({start, count}) => {
            const curve = new Float64Array(3 * (count + 1));
            curve.set(positions.subarray(3 * start, 3 * (start + count)));
            curve.set(positions.subarray(3 * start, 3 * start + 3), 3 * count);
            return curve;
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
     * Hacia dónde crece y cuánto: es el campo magnético de una corriente que recorre la curva.
     * @param {number} x @param {number} y @param {number} z
     * @param {Float64Array} out — recibe xyz
     */
    gradient(x, y, z, out) {
        let gx = 0, gy = 0, gz = 0;
        for (const curve of this._curves) {
            let ax = curve[0] - x, ay = curve[1] - y, az = curve[2] - z, a = Math.sqrt(ax * ax + ay * ay + az * az);
            for (let i = 3; i < curve.length; i += 3) {
                const bx = curve[i] - x, by = curve[i + 1] - y, bz = curve[i + 2] - z;
                const b = Math.sqrt(bx * bx + by * by + bz * bz), ab = a * b;
                const f = (a + b) / (ab * (ab + ax * bx + ay * by + az * bz));
                gx += f * (ay * bz - az * by);
                gy += f * (az * bx - ax * bz);
                gz += f * (ax * by - ay * bx);
                ax = bx;
                ay = by;
                az = bz;
                a = b;
            }
        }
        out[0] = gx;
        out[1] = gy;
        out[2] = gz;
    }
}
