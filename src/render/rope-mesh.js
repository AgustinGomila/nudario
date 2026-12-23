/**
 * RopeMesh — Malla de las cuerdas abiertas, del poste y de su traba. Sin WebGL: solo arrays.
 *
 * Se parece a TubeMesh, pero acá la cuerda tiene puntas, redondeadas, y cada anillo gira con la torsión de la cuerda:
 * así se ve una línea pintada a lo largo. La simulación tiene el poste sobre el eje z; en pantalla es el vertical, y.
 */

import {cross, dot, unit} from '../core/geometry/vectors.js';
import {ROPE_RADIUS} from '../core/rope/contacts.js';
import {POST_HALF_HEIGHT} from '../core/rope/practical-knots.js';
import {floatsOf} from './vertex-layout.js';

/** Puntos por lado, vértices por anillo, y anillos de cada punta redondeada. */
const SUBDIVISIONS = 3, SIDES = 16, CAP_RINGS = 4;
const POST_SIDES = 48, TURN = 2 * Math.PI;

/** Cada vértice: posición; normal; tensión 0..1, hacia la línea pintada −1..1, y si es del poste. */
export const ROPE_LAYOUT = Object.freeze([3, 3, 3]);
const VERTEX_FLOATS = floatsOf(ROPE_LAYOUT);

export class RopeMesh {
    /**
     * @param {import('../core/rope/rope.js').Rope} rope
     * @param {number} post — radio; 0: no hay
     * @param {number[]} center — de lo que se mira, xyz de la simulación
     */
    constructor(rope, post, center) {
        this._rope = rope;
        this._center = center;
        /** De cada cuerda: su primer vértice, sus lados, y sus anillos con los de las puntas. */
        this._strands = rope.marks.map((_, k) => {
            const start = rope.ends[2 * k], edges = rope.ends[2 * k + 1] - start;
            return {start, edges, rings: edges * SUBDIVISIONS + 1 + 2 * CAP_RINGS};
        });
        const rings = this._strands.reduce((sum, strand) => sum + strand.rings, 0), ropeVertices = rings * SIDES;
        const [x, y, z] = center.map((v) => -v), fixed = [];
        if (post > 0) fixed.push(buildCylinder(post, POST_HALF_HEIGHT, [x, y, z], [0, 0, 1]));
        for (const bar of rope.bars) fixed.push(buildCylinder(bar.radius, bar.half, [x, y, z + bar.height], bar.way));
        const fixedVertices = fixed.flatMap(({vertices}) => vertices);
        this.vertices = new Float32Array(ropeVertices * VERTEX_FLOATS + fixedVertices.length);
        this.vertices.set(fixedVertices, ropeVertices * VERTEX_FLOATS);
        const indices = [];
        let ring = 0;
        for (const strand of this._strands) {
            for (let k = 0; k + 1 < strand.rings; k++) pushFaces(indices, (ring + k) * SIDES, SIDES);
            ring += strand.rings;
        }
        let from = ropeVertices;
        for (const part of fixed) {
            for (const i of part.indices) indices.push(from + i);
            from += part.vertices.length / VERTEX_FLOATS;
        }
        this.indices = Uint32Array.from(indices);
    }

    /**
     * Rehace la cuerda como está ahora. El poste no cambia.
     * @param {number} fullTension — la que se pinta con el último color
     */
    update(fullTension) {
        let at = 0;
        this._strands.forEach((strand, k) => {
            at = this._emitStrand(strand, this._rope.marks[k], fullTension, at);
        });
    }

    /**
     * @param {{start: number, edges: number}} strand
     * @param {number[]} mark — la dirección pegada a su primer lado
     * @param {number} fullTension
     * @param {number} at — dónde escribir
     * @returns {number} dónde sigue
     */
    _emitStrand({start, edges}, mark, fullTension, at) {
        const {tension, twist} = this._rope, last = edges * SUBDIVISIONS;
        const tensionAt = (edge) => Math.max(0, Math.min(1, tension[start + edge] / fullTension));
        let normal = mark, next = at;
        for (let k = 0; k <= last; k++) {
            const edge = Math.min(edges - 1, Math.floor(k / SUBDIVISIONS)), t = k / SUBDIVISIONS - edge;
            const {point, tangent} = this._curveAt(start, edges, edge, t);
            // La torsión de un vértice se reparte entre los anillos que lo rodean
            const vertex = Math.round(k / SUBDIVISIONS), inside = vertex > 0 && vertex < edges;
            normal = turned(normal, tangent, inside ? twist[start + vertex] / SUBDIVISIONS : 0);
            // Entre la mitad de un lado y la del otro, para que el color no salte
            const other = Math.max(0, Math.min(edges - 1, t < 0.5 ? edge - 1 : edge + 1)), mix = Math.abs(t - 0.5);
            const shade = (1 - mix) * tensionAt(edge) + mix * tensionAt(other);
            if (k === 0) next = this._emitCap(point, tangent, normal, shade, -1, next);
            next = this._emitRing(point, tangent, normal, shade, 0, next);
            if (k === last) next = this._emitCap(point, tangent, normal, shade, 1, next);
        }
        return next;
    }

    /**
     * Punto y tangente de la curva suave (Catmull–Rom) por los vértices de una cuerda abierta.
     * @param {number} start — su primer vértice
     * @param {number} edges
     * @param {number} edge — contado desde el primero
     * @param {number} t — 0..1 sobre el lado
     */
    _curveAt(start, edges, edge, t) {
        const p = this._rope.positions, at = (k) => 3 * (start + Math.max(0, Math.min(edges, k)));
        const p0 = at(edge - 1), p1 = at(edge), p2 = at(edge + 1), p3 = at(edge + 2), point = [], tangent = [];
        for (let c = 0; c < 3; c++) {
            const from = (p[p2 + c] - p[p0 + c]) / 2, to = (p[p3 + c] - p[p1 + c]) / 2, d = p[p2 + c] - p[p1 + c];
            const q = 3 * d - 2 * from - to, r = from + to - 2 * d;
            point.push(p[p1 + c] + t * (from + t * (q + t * r)));
            tangent.push(from + t * (2 * q + 3 * t * r));
        }
        return {point, tangent: unit(tangent)};
    }

    /**
     * Media esfera en una punta.
     * @param {number[]} point
     * @param {number[]} tangent
     * @param {number[]} normal
     * @param {number} shade — tensión 0..1
     * @param {number} side — −1 al comienzo, 1 al final
     * @param {number} at
     * @returns {number} dónde sigue
     */
    _emitCap(point, tangent, normal, shade, side, at) {
        let next = at;
        for (let k = 1; k <= CAP_RINGS; k++) {
            // Al comienzo va del polo hacia la cuerda; al final, al revés
            const lift = side < 0 ? 1 - (k - 1) / CAP_RINGS : k / CAP_RINGS;
            next = this._emitRing(point, tangent, normal, shade, side * lift * Math.PI / 2, next);
        }
        return next;
    }

    /**
     * @param {number[]} point — el centro
     * @param {number[]} tangent
     * @param {number[]} normal — hacia la línea pintada
     * @param {number} shade — tensión 0..1
     * @param {number} latitude — radianes: 0 en la cuerda, ±π/2 en el polo de una punta
     * @param {number} at
     * @returns {number} dónde sigue
     */
    _emitRing(point, tangent, normal, shade, latitude, at) {
        const {vertices: out, _center: center} = this, side = cross(tangent, normal);
        const flat = Math.cos(latitude), up = Math.sin(latitude);
        let o = at;
        for (let s = 0; s < SIDES; s++) {
            const angle = 2 * Math.PI * s / SIDES, cos = Math.cos(angle), sin = Math.sin(angle);
            const out3 = [0, 1, 2].map((c) => flat * (cos * normal[c] + sin * side[c]) + up * tangent[c]);
            out.set(toScreen(point.map((v, c) => v + ROPE_RADIUS * out3[c] - center[c])), o);
            out.set(toScreen(out3), o + 3);
            out[o + 6] = shade;
            out[o + 7] = cos;
            out[o + 8] = 0;
            o += VERTEX_FLOATS;
        }
        return o;
    }
}

/** De la simulación, con el poste sobre z, a la pantalla, con y hacia arriba. @param {number[]} v */
const toScreen = ([x, y, z]) => [x, z, -y];

/**
 * Lleva una normal a otra tangente sin torcerla, y después la gira.
 * @param {number[]} normal
 * @param {number[]} tangent — unitaria
 * @param {number} angle — radianes
 */
function turned(normal, tangent, angle) {
    const along = dot(normal, tangent), flat = unit(normal.map((v, c) => v - along * tangent[c]));
    if (angle === 0) return flat;
    const side = cross(tangent, flat), cos = Math.cos(angle), sin = Math.sin(angle);
    return flat.map((v, c) => cos * v + sin * side[c]);
}

/**
 * Las caras entre un anillo y el siguiente.
 * @param {number[]} indices — donde se suman
 * @param {number} from — primer vértice del anillo
 * @param {number} sides
 */
function pushFaces(indices, from, sides) {
    for (let s = 0; s < sides; s++) {
        const a = from + s, b = from + (s + 1) % sides;
        indices.push(a, b, a + sides, a + sides, b, b + sides);
    }
}

/**
 * Un cilindro con sus dos tapas.
 * @param {number} radius
 * @param {number} half — la mitad del largo
 * @param {number[]} middle — respecto de lo que se mira
 * @param {number[]} axis — unitario
 */
function buildCylinder(radius, half, middle, axis) {
    const vertices = [], indices = [], u = unit(cross(axis, Math.abs(axis[2]) < 0.5 ? [0, 0, 1] : [0, 1, 0]));
    const v = cross(axis, u), back = axis.map((c) => -c);
    const ring = (r, along, normal) => {
        for (let s = 0; s < POST_SIDES; s++) {
            const angle = TURN * s / POST_SIDES;
            const out = u.map((c, k) => Math.cos(angle) * c + Math.sin(angle) * v[k]);
            const point = middle.map((c, k) => c + r * out[k] + along * axis[k]);
            vertices.push(...toScreen(point), ...toScreen(normal ?? out), 0, -1, 1);
        }
    };
    const pair = (first, second) => {
        const from = vertices.length / VERTEX_FLOATS;
        first();
        second();
        pushFaces(indices, from, POST_SIDES);
    };
    pair(() => ring(radius, -half), () => ring(radius, half));
    pair(() => ring(radius, half, axis), () => ring(0, half, axis));
    pair(() => ring(0, -half, back), () => ring(radius, -half, back));
    return {vertices, indices};
}
