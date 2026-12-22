/**
 * TubeMesh — Malla de tubo alrededor de las curvas de un nudo. Sin WebGL: solo arrays.
 *
 * La curva se suaviza con Catmull–Rom y cada punto lleva un anillo de vértices. Los anillos se
 * orientan por transporte paralelo (el marco de Frenet da saltos donde la curvatura se anula) y
 * el giro que sobra al cerrar la vuelta se reparte a lo largo de la curva.
 */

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
        this.vertices = new Float32Array(rings * SIDES * VERTEX_FLOATS);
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
        const {positions: p, vertexCount, next, previous} = this._knot;
        const path = this._path, tangent = this._tangent;
        for (let i = 0; i < vertexCount; i++) {
            const p0 = 3 * previous[i], p1 = 3 * i, p2 = 3 * next[i], p3 = 3 * next[next[i]];
            for (let s = 0; s < SUBDIVISIONS; s++) {
                const t = s / SUBDIVISIONS, o = 3 * (i * SUBDIVISIONS + s);
                let length = 0;
                for (let c = 0; c < 3; c++) {
                    const b = (p[p2 + c] - p[p0 + c]) / 2, e = (p[p3 + c] - p[p1 + c]) / 2, d = p[p2 + c] - p[p1 + c];
                    const q = 3 * d - 2 * b - e, r = b + e - 2 * d;
                    path[o + c] = p[p1 + c] + t * (b + t * (q + t * r));
                    tangent[o + c] = b + t * (2 * q + 3 * t * r);
                    length += tangent[o + c] ** 2;
                }
                length = Math.sqrt(length) || 1;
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
        let v = from * SIDES * VERTEX_FLOATS;
        for (let k = 0; k < rings; k++) {
            const o = 3 * (from + k);
            const [bx, by, bz] = binormal(t, n, o);
            for (let s = 0; s < SIDES; s++) {
                const angle = 2 * Math.PI * s / SIDES + twist * k / rings;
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
            }
        }
    }
}

function buildIndices(knot, rings) {
    const indices = new Uint32Array(rings * SIDES * 6);
    let o = 0;
    for (const {start, count} of knot.components) {
        const from = start * SUBDIVISIONS, total = count * SUBDIVISIONS;
        for (let k = 0; k < total; k++) {
            const a = (from + k) * SIDES, b = (from + (k + 1) % total) * SIDES;
            for (let s = 0; s < SIDES; s++) {
                const s2 = (s + 1) % SIDES;
                indices.set([a + s, a + s2, b + s, b + s, a + s2, b + s2], o);
                o += 6;
            }
        }
    }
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
