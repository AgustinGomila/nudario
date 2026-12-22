/**
 * TubeMesh — Malla de tubo alrededor de las curvas de un nudo. Sin WebGL: solo arrays.
 *
 * La curva se suaviza con Catmull–Rom y cada punto lleva un anillo de vértices. Los anillos se
 * orientan por transporte paralelo (el marco de Frenet da saltos donde la curvatura se anula) y
 * el giro que sobra al cerrar la vuelta se reparte a lo largo de la curva.
 */

import {smoothPoint} from '../core/geometry/curves.js';

/** Puntos por lado y vértices por anillo. */
const SUBDIVISIONS = 3;
const SIDES = 16;

/** Floats por vértice: posición (3), normal (3), avance 0..1 sobre la curva, componente. */
export const VERTEX_FLOATS = 8;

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

    /** Rehace los vértices con las posiciones actuales del nudo. */
    update(radius) {
        this._smooth();
        this._knot.components.forEach(({start, count}, c) => {
            const from = start * SUBDIVISIONS, rings = count * SUBDIVISIONS;
            this._transport(from, rings);
            this._emit(from, rings, c, radius, this._closingTwist(from, rings));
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

    _transport(from, rings) {
        const {_tangent: t, _normal: n} = this;
        const first = 3 * from;
        // Cualquier perpendicular sirve para empezar: se usa el eje menos alineado
        const axis = [0, 1, 2].reduce((a, b) => (Math.abs(t[first + b]) < Math.abs(t[first + a]) ? b : a));
        const seed = [0, 0, 0];
        seed[axis] = 1;
        perpendicular(seed, t, first, n, first);
        for (let k = 1; k < rings; k++) {
            const o = first + 3 * k;
            perpendicular([n[o - 3], n[o - 2], n[o - 1]], t, o, n, o);
        }
    }

    /** Ángulo entre el primer anillo y el último ya transportado hasta él. */
    _closingTwist(from, rings) {
        const {_tangent: t, _normal: n} = this;
        const first = 3 * from, last = first + 3 * (rings - 1), carried = [0, 0, 0];
        perpendicular([n[last], n[last + 1], n[last + 2]], t, first, carried, 0);
        const [bx, by, bz] = binormal(t, n, first);
        const x = carried[0] * n[first] + carried[1] * n[first + 1] + carried[2] * n[first + 2];
        const y = carried[0] * bx + carried[1] * by + carried[2] * bz;
        return -Math.atan2(y, x);
    }

    _emit(from, rings, component, radius, twist) {
        const {_path: p, _tangent: t, _normal: n, vertices: out} = this;
        let v = (from + component) * SIDES * VERTEX_FLOATS;
        const {scale, next} = this._knot;
        for (let k = 0; k <= rings; k++) {
            const closing = k === rings, ring = closing ? from : from + k, o = 3 * ring;
            const vertex = Math.floor(ring / SUBDIVISIONS), part = ring / SUBDIVISIONS - vertex;
            const r = scale ? radius * (scale[vertex] + part * (scale[next[vertex]] - scale[vertex])) : radius;
            const [bx, by, bz] = binormal(t, n, o);
            for (let s = 0; s < SIDES; s++) {
                const angle = 2 * Math.PI * s / SIDES + (closing ? 0 : twist * k / rings);
                const cos = Math.cos(angle), sin = Math.sin(angle);
                const nx = cos * n[o] + sin * bx, ny = cos * n[o + 1] + sin * by, nz = cos * n[o + 2] + sin * bz;
                out[v++] = p[o] + r * nx;
                out[v++] = p[o + 1] + r * ny;
                out[v++] = p[o + 2] + r * nz;
                out[v++] = nx;
                out[v++] = ny;
                out[v++] = nz;
                out[v++] = k / rings;
                out[v++] = component;
            }
        }
    }
}

function buildIndices(knot, rings) {
    const indices = new Uint32Array(rings * SIDES * 6);
    let o = 0;
    knot.components.forEach(({start, count}, component) => {
        const from = start * SUBDIVISIONS + component, total = count * SUBDIVISIONS;
        for (let k = 0; k < total; k++) {
            const a = (from + k) * SIDES, b = a + SIDES;
            for (let s = 0; s < SIDES; s++) {
                const s2 = (s + 1) % SIDES;
                indices.set([a + s, a + s2, b + s, b + s, a + s2, b + s2], o);
                o += 6;
            }
        }
    });
    return indices;
}

/** Escribe en out[o..] la parte unitaria de `v` perpendicular a la tangente t[at..]. */
function perpendicular(v, t, at, out, o) {
    const dot = v[0] * t[at] + v[1] * t[at + 1] + v[2] * t[at + 2];
    const x = v[0] - dot * t[at], y = v[1] - dot * t[at + 1], z = v[2] - dot * t[at + 2];
    const length = Math.hypot(x, y, z) || 1;
    out[o] = x / length;
    out[o + 1] = y / length;
    out[o + 2] = z / length;
}

function binormal(t, n, o) {
    return [
        t[o + 1] * n[o + 2] - t[o + 2] * n[o + 1],
        t[o + 2] * n[o] - t[o] * n[o + 2],
        t[o] * n[o + 1] - t[o + 1] * n[o],
    ];
}
