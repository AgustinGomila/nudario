/**
 * TubeMesh — Malla de tubo alrededor de las curvas de un nudo. Sin WebGL: solo arrays.
 *
 * La curva se suaviza con Catmull–Rom y cada punto lleva un anillo de vértices. Los anillos se
 * orientan por transporte paralelo (el marco de Frenet da saltos donde la curvatura se anula) y
 * el giro que sobra al cerrar la vuelta se reparte a lo largo de la curva.
 */

import {smoothPoint} from '../core/geometry/curves.js';
import {axisVector} from '../core/geometry/vectors.js';
import {floatsOf} from './vertex-layout.js';

/** Puntos por lado y vértices por anillo. */
export const SUBDIVISIONS = 3;
export const SIDES = 16;

/**
 * Cada vértice: posición; normal; avance 0..1 sobre la curva, componente y valor para la escala de color. En floats por
 * atributo.
 */
export const VERTEX_LAYOUT = Object.freeze([3, 3, 3]);
export const VERTEX_FLOATS = floatsOf(VERTEX_LAYOUT);
/** Dos triángulos por cara. */
const FACE_INDICES = 6;

export class TubeMesh {
    /** @param {import('../core/knots/knot.js').Knot} knot */
    constructor(knot) {
        this._knot = knot;
        const rings = knot.vertexCount * SUBDIVISIONS;
        // Uno más por componente: el de cierre repite el primero con avance 1. Si el último tramo volviera al
        // avance 0, el color a lo largo pasaría por todos los tonos en ese solo tramo
        const emitted = rings + knot.components.length;
        this.vertices = new Float32Array(emitted * SIDES * VERTEX_FLOATS);
        this.indices = buildIndices(knot, rings);
        this._path = new Float64Array(3 * rings);
        this._normal = new Float64Array(3 * rings);
        this._tangent = new Float64Array(3 * rings);
    }

    /**
     * Rehace los vértices con las posiciones actuales del nudo.
     * @param {number} radius — del tubo, en lados
     * @param {Float64Array|null} [values] — de cada vértice del nudo, −1..1, para la escala de color; null: todos 0
     */
    update(radius, values = null) {
        this._smooth();
        this._knot.components.forEach(({start, count}, c) => {
            const from = start * SUBDIVISIONS, rings = count * SUBDIVISIONS;
            this._transport(from, rings);
            this._emit(from, rings, c, radius, this._closingTwist(from, rings), values);
        });
    }

    _smooth() {
        const path = this._path, tangent = this._tangent;
        for (let i = 0; i < this._knot.vertexCount; i++) {
            for (let s = 0; s < SUBDIVISIONS; s++) {
                const o = 3 * (i * SUBDIVISIONS + s);
                smoothPoint(this._knot, i, s / SUBDIVISIONS, path, o, tangent);
                const length = Math.hypot(tangent[o], tangent[o + 1], tangent[o + 2]) || 1;
                for (let c = 0; c < 3; c++) tangent[o + c] /= length;
            }
        }
    }

    /**
     * Lleva la normal de un anillo al siguiente sin torcerla.
     * @param {number} from — primer anillo de la componente
     * @param {number} rings — cuántos tiene
     */
    _transport(from, rings) {
        const {_tangent: t, _normal: n} = this;
        const first = 3 * from;
        // Cualquier perpendicular sirve para empezar: se usa el eje menos alineado
        const axis = [0, 1, 2].reduce((a, b) => (Math.abs(t[first + b]) < Math.abs(t[first + a]) ? b : a));
        perpendicular(axisVector(axis), t, first, n, first);
        for (let k = 1; k < rings; k++) {
            const o = first + 3 * k;
            perpendicular([n[o - 3], n[o - 2], n[o - 1]], t, o, n, o);
        }
    }

    /**
     * Ángulo entre el primer anillo y el último ya transportado hasta él.
     * @param {number} from — primer anillo de la componente
     * @param {number} rings — cuántos tiene
     */
    _closingTwist(from, rings) {
        const {_tangent: t, _normal: n} = this;
        const first = 3 * from, last = first + 3 * (rings - 1), carried = [0, 0, 0];
        perpendicular([n[last], n[last + 1], n[last + 2]], t, first, carried, 0);
        const [bx, by, bz] = binormal(t, n, first);
        const x = carried[0] * n[first] + carried[1] * n[first + 1] + carried[2] * n[first + 2];
        const y = carried[0] * bx + carried[1] * by + carried[2] * bz;
        return -Math.atan2(y, x);
    }

    /**
     * Escribe los vértices de una componente.
     * @param {number} from — primer anillo de la componente
     * @param {number} rings — cuántos tiene
     * @param {number} component
     * @param {number} radius — del tubo
     * @param {number} twist — lo que hay que torcerlo en total para que cierre, en radianes
     * @param {Float64Array|null} values — de update()
     */
    _emit(from, rings, component, radius, twist, values) {
        const {_path: p, _tangent: t, _normal: n, vertices: out} = this;
        let v = (from + component) * SIDES * VERTEX_FLOATS;
        for (let k = 0; k <= rings; k++) {
            const closing = k === rings, o = 3 * (closing ? from : from + k);
            const [bx, by, bz] = binormal(t, n, o), value = values ? this._valueAt(values, o / 3) : 0;
            for (let s = 0; s < SIDES; s++) {
                const angle = 2 * Math.PI * s / SIDES + (closing ? 0 : twist * k / rings);
                const cos = Math.cos(angle), sin = Math.sin(angle);
                const nx = cos * n[o] + sin * bx, ny = cos * n[o + 1] + sin * by, nz = cos * n[o + 2] + sin * bz;
                out[v++] = p[o] + radius * nx;
                out[v++] = p[o + 1] + radius * ny;
                out[v++] = p[o + 2] + radius * nz;
                out[v++] = nx;
                out[v++] = ny;
                out[v++] = nz;
                out[v++] = k / rings;
                out[v++] = component;
                out[v++] = value;
            }
        }
    }

    /**
     * Valor de un anillo, entre los de los dos vértices del nudo que lo rodean.
     * @param {Float64Array} values
     * @param {number} ring
     */
    _valueAt(values, ring) {
        const vertex = Math.floor(ring / SUBDIVISIONS), t = ring / SUBDIVISIONS - vertex;
        return (1 - t) * values[vertex] + t * values[this._knot.next[vertex]];
    }
}

/**
 * Triángulos del tubo.
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {number} rings — en total
 */
function buildIndices(knot, rings) {
    const indices = new Uint32Array(rings * SIDES * FACE_INDICES);
    let o = 0;
    knot.components.forEach(({start, count}, component) => {
        const from = start * SUBDIVISIONS + component, total = count * SUBDIVISIONS;
        for (let k = 0; k < total; k++) {
            const a = (from + k) * SIDES, b = a + SIDES;
            for (let s = 0; s < SIDES; s++) {
                const s2 = (s + 1) % SIDES;
                indices.set([a + s, a + s2, b + s, b + s, a + s2, b + s2], o);
                o += FACE_INDICES;
            }
        }
    });
    return indices;
}

/**
 * Escribe en out[o..] la parte unitaria de `v` perpendicular a la tangente t[at..].
 * @param {ArrayLike<number>} v — xyz
 * @param {ArrayLike<number>} t — tangentes unitarias, xyz de cada una
 * @param {number} at — dónde empieza la tangente en `t`
 * @param {number[]|Float64Array|Float32Array} out
 * @param {number} o — dónde escribir en `out`
 */
function perpendicular(v, t, at, out, o) {
    const dot = v[0] * t[at] + v[1] * t[at + 1] + v[2] * t[at + 2];
    const x = v[0] - dot * t[at], y = v[1] - dot * t[at + 1], z = v[2] - dot * t[at + 2];
    const length = Math.hypot(x, y, z) || 1;
    out[o] = x / length;
    out[o + 1] = y / length;
    out[o + 2] = z / length;
}

/**
 * Producto vectorial de la tangente y la normal de un anillo.
 * @param {ArrayLike<number>} t — tangentes, xyz de cada una
 * @param {ArrayLike<number>} n — normales, ídem
 * @param {number} o — dónde empiezan las del anillo
 */
function binormal(t, n, o) {
    return [
        t[o + 1] * n[o + 2] - t[o + 2] * n[o + 1],
        t[o + 2] * n[o] - t[o] * n[o + 2],
        t[o] * n[o + 1] - t[o + 1] * n[o],
    ];
}
