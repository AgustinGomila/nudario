/**
 * generators.js — Curvas de nudos y enlaces a partir de fórmulas o de trenzas.
 *
 * Cada generador devuelve una lista de curvas cerradas (una por componente), sin escala: la
 * fija Knot.fromCurves.
 */

import {sampleClosed, smoothPoint} from '../geometry/curves.js';
import {Knot} from './knot.js';

/** Puntos por curva de las fórmulas: bastan para que el remuestreo no recorte las vueltas. */
const SAMPLES = 1200;

/**
 * Nudo tórico (p, q): da p vueltas alrededor del eje y q por el tubo. Con mcd(p, q) = d > 1
 * es un enlace de d componentes.
 * @param {number} p — vueltas alrededor del eje
 * @param {number} q — vueltas por el tubo
 * @param {{major?: number, minor?: number}} [radii] — del toro: del eje al centro del tubo, y del tubo
 */
export function torus(p, q, {major = 2, minor = 0.9} = {}) {
    const d = gcd(p, q);
    return Array.from({length: d}, (_, k) => sampleClosed((t) => {
        const around = p / d * t, tube = q / d * t + 2 * Math.PI * k / p;
        const r = major + minor * Math.cos(tube);
        return [r * Math.cos(around), r * Math.sin(around), minor * Math.sin(tube)];
    }, SAMPLES));
}

/** Ocho (4₁), con la parametrización clásica de simetría visible. */
export function figureEight() {
    return [sampleClosed((t) => {
        const r = 2 + Math.cos(2 * t);
        return [r * Math.cos(3 * t), r * Math.sin(3 * t), Math.sin(4 * t)];
    }, SAMPLES)];
}

/**
 * Nudo de Lissajous: un coseno por eje, con sus frecuencias y fases.
 * @param {number[]} frequencies — una por eje
 * @param {number[]} phases — ídem, en radianes
 */
export function lissajous(frequencies, phases) {
    return [sampleClosed((t) => frequencies.map((f, axis) => Math.cos(f * t + phases[axis])), SAMPLES)];
}

/**
 * Clausura de una trenza. `word` lista los cruces en orden: +k cruza las hebras k y k+1 en un
 * sentido y −k en el otro (los generadores σₖ y σₖ⁻¹ del grupo de trenzas).
 *
 * Las hebras giran alrededor del eje z, cada una en su radio, y se cruzan intercambiándolo con
 * alturas opuestas. Seguirlas hasta volver al comienzo da las componentes.
 * @param {number} strands
 * @param {number[]} word
 */
export function closedBraid(strands, word) {
    const STEPS = 24, INNER_RADIUS = 1.8, SPACING = 1, HEIGHT = 0.45;
    const point = (step, position, height) => {
        const angle = 2 * Math.PI * step / (STEPS * word.length);
        const r = INNER_RADIUS + SPACING * position;
        return [r * Math.cos(angle), r * Math.sin(angle), height];
    };

    const visited = new Set();
    const curves = [];
    for (let first = 0; first < strands; first++) {
        if (visited.has(first)) continue;
        const curve = [];
        let position = first;
        do {
            visited.add(position);
            word.forEach((generator, w) => {
                const low = Math.abs(generator) - 1;
                const move = position === low ? 1 : position === low + 1 ? -1 : 0;
                for (let s = 0; s < STEPS; s++) {
                    const u = s / STEPS;
                    const eased = u * u * (3 - 2 * u);
                    // sin²: sale y llega horizontal, sin quiebre entre un cruce y el siguiente
                    const height = move * Math.sign(generator) * HEIGHT * Math.sin(Math.PI * u) ** 2;
                    curve.push(point(w * STEPS + s, position + move * eased, height));
                }
                position += move;
            });
        } while (position !== first);
        curves.push(curve);
    }
    return curves;
}

/** Distancia entre un eslabón de la cadena brunniana y el siguiente. */
const LINK_STEP = 3;
/**
 * Cuánto se inclina la cadena sobre su largo, y cada eslabón respecto del anterior, en radianes. Derecha es simétrica:
 * varios cruces cambiarían a la vez en el mismo punto de una pared, y no se sabría con qué movimiento.
 */
const CHAIN_TILT = 0.3, LINK_TWIST = 0.15;
/** Puntos por tramo al suavizarla, y los de cada aro. */
const LINK_DETAIL = 12, RING_POINTS = 16;
/** Una mitad de la banda del medio, de la punta de arriba a la de abajo; la otra es igual, del otro lado. */
const BAND_SIDE = Object.freeze([
    [4, 0, 1], [3.4, 0.85, 1], [2.3, 0.95, 1.2], [1.1, 0.6, 1.8], [0.15, 0.45, 1.4], [0, 0.45, 0],
    [0.15, 0.45, -1.4], [1.1, 0.6, -1.8], [2.3, 0.95, -1.2], [3.4, 0.85, -1], [4, 0, -1],
]);

/**
 * Cadena brunniana: al sacar una cuerda cualquiera, las demás se sueltan. Como en las pulseras de gomitas, cada banda
 * está doblada en dos, y su doblez pasa por las dos puntas de la anterior. En los extremos hay un aro: uno por el
 * doblez de la primera banda, y otro por las puntas de la última. Con tres cuerdas son los anillos borromeos.
 * @param {number} count — de cuerdas, tres o más
 */
export function brunnianChain(count) {
    const ringOf = (place) => Array.from({length: RING_POINTS}, (_, k) => place(2 * Math.PI * k / RING_POINTS));
    const first = ringOf((t) => [-0.2 - 1.1 * Math.cos(t), 1.3 * Math.sin(t), 0]);
    const last = ringOf((t) => [1.1 - 1.1 * Math.cos(t), 0, 1.8 * Math.sin(t)]);
    const band = [...BAND_SIDE, ...BAND_SIDE.slice(1, -1).reverse().map(([x, y, z]) => [x, -y, z])];
    return Array.from({length: count}, (_, c) => {
        const curve = smoothed(c === 0 ? first : c === count - 1 ? last : band);
        const angle = CHAIN_TILT + LINK_TWIST * (c - (count - 1) / 2), cos = Math.cos(angle), sin = Math.sin(angle);
        return curve.map(([x, y, z]) => [
            x + LINK_STEP * Math.max(0, c - 1), cos * y - sin * z, sin * y + cos * z,
        ]);
    });
}

/** La curva suave que pasa por esos puntos. @param {number[][]} points */
function smoothed(points) {
    const polygon = new Knot(Float64Array.from(points.flat()), [{start: 0, count: points.length}]);
    return points.flatMap((_, i) => Array.from({length: LINK_DETAIL}, (__, k) => {
        const point = [0, 0, 0];
        smoothPoint(polygon, i, k / LINK_DETAIL, point);
        return point;
    }));
}

/**
 * Máximo común divisor.
 * @param {number} a
 * @param {number} b
 */
export function gcd(a, b) {
    return b === 0 ? a : gcd(b, a % b);
}
