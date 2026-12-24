/**
 * solid.js — La cuerda como sólido cerrado y con medidas reales, para llevarla a otro programa o a una impresora 3D.
 */

import {segmentDistance} from '../core/geometry/segments.js';
import {RibbonMesh} from './ribbon-mesh.js';
import {SUBDIVISIONS, TubeMesh, VERTEX_FLOATS} from './tube-mesh.js';

/** Lugar de la normal en cada vértice de la malla. */
const NORMAL_AT = 3;
/** En media circunferencia, lo que separa a las puntas respecto del largo del arco. */
const HALF_TURN = 2 / Math.PI;

/**
 * @typedef {Object} Solid
 * @property {Float64Array} positions — xyz por vértice, en milímetros; la y va para arriba, y el sólido se apoya en
 *   y = 0
 * @property {Float64Array} normals — ídem, unitarias
 * @property {Uint32Array[]} parts — por cuerda, sus triángulos: tres vértices cada uno, en sentido antihorario desde
 *   afuera
 * @property {number} scale — milímetros por unidad del nudo
 */

/**
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {number} radius — de la cuerda, en lados
 * @param {number} size — milímetros que mide el lado más largo de la caja que lo contiene
 * @param {import('./ribbon-mesh.js').Ribbon|null} [ribbon] — una cinta en lugar del tubo
 * @returns {Solid}
 */
export function buildSolid(knot, radius, size, ribbon = null) {
    const mesh = ribbon ? ribbonMesh(knot, ribbon) : new TubeMesh(knot), positions = [], normals = [];
    mesh.update(ribbon ? ribbon.width / 2 : radius);
    const ringSize = mesh.section.points.length;
    // Con una cantidad impar de medios giros, cada punto cierra con el del otro lado
    const shift = ribbon && ribbon.halfTurns % 2 !== 0 ? ringSize / 2 : 0;
    const parts = knot.components.map(({start, count}, c) => {
        // La malla repite el primer anillo de cada cuerda para cerrarla. Acá se usa el mismo: si no, quedaría una
        // costura abierta
        const rings = count * SUBDIVISIONS, own = rings * ringSize;
        const from = (start * SUBDIVISIONS + c) * ringSize, first = positions.length / 3;
        for (let v = from; v < from + own; v++) {
            const o = v * VERTEX_FLOATS;
            positions.push(...mesh.vertices.subarray(o, o + 3));
            normals.push(...mesh.vertices.subarray(o + NORMAL_AT, o + NORMAL_AT + 3));
        }
        const perVertex = mesh.indices.length / knot.vertexCount;
        return mesh.indices.slice(start * perVertex, (start + count) * perVertex).map((v) => {
            const k = v - from;
            return first + (k < own ? k : (k - own + shift) % ringSize);
        });
    });
    const [low, high] = [Math.min, Math.max].map((pick) => [0, 1, 2].map((c) => (
        positions.reduce((best, v, i) => (i % 3 === c ? pick(best, v) : best), positions[c]))));
    const scale = size / Math.max(...high.map((v, c) => v - low[c]));
    const origin = [(low[0] + high[0]) / 2, low[1], (low[2] + high[2]) / 2];
    return {
        positions: Float64Array.from(positions, (v, i) => (v - origin[i % 3]) * scale),
        normals: Float64Array.from(normals),
        parts, scale,
    };
}

/**
 * La cinta tal como se la ve, con lo que se fue torciendo.
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {import('./ribbon-mesh.js').Ribbon} ribbon
 */
function ribbonMesh(knot, {plane, halfTurns, twists}) {
    const mesh = new RibbonMesh(knot, plane);
    mesh.setHalfTurns(halfTurns);
    if (twists) mesh.twists = twists;
    return mesh;
}

/**
 * Lugar libre entre las hebras, en lados: negativo si se superponen, e infinito si hay una sola, como en un círculo.
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {number} radius — de la cuerda, en lados
 */
export function strandGap({positions, vertexCount, next, componentOf, components}, radius) {
    let smallest = Infinity;
    for (let i = 0; i < vertexCount; i++) {
        for (let j = i + 1; j < vertexCount; j++) {
            const distance = segmentDistance(positions, i, next[i], j, next[j]);
            // Si de uno a otro la cuerda no llega a dar media vuelta, son la misma hebra
            const along = componentOf[i] === componentOf[j]
                ? Math.min(j - i, components[componentOf[i]].count - (j - i)) - 1 : Infinity;
            if (distance < HALF_TURN * along) smallest = Math.min(smallest, distance);
        }
    }
    return smallest - 2 * radius;
}
