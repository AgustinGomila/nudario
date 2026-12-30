/**
 * TubeMesh — Malla de tubo alrededor de las curvas de un nudo. Sin WebGL: solo arrays.
 *
 * La curva se suaviza con Catmull–Rom y cada punto lleva un anillo de vértices. Los anillos se
 * orientan por transporte paralelo (el marco de Frenet da saltos donde la curvatura se anula) y
 * el giro que sobra al cerrar la vuelta se reparte a lo largo de la curva.
 */

import {smoothCurve} from '../core/geometry/curves.js';
import {axisVector, cross} from '../core/geometry/vectors.js';
import {farthestOrder} from './draw-order.js';
import {floatsOf} from './vertex-layout.js';

/** Puntos por lado y vértices por anillo; más, para mirarlo desde adentro: donde dobla se ve su contorno de cerca. */
export const SUBDIVISIONS = 3;
const SIDES = 16, INNER_SIDES = 64;

/**
 * Cada vértice: posición; normal; avance 0..1 sobre la curva, componente y valor para la escala de color. En floats por
 * atributo.
 */
export const VERTEX_LAYOUT = Object.freeze([3, 3, 3]);
export const VERTEX_FLOATS = floatsOf(VERTEX_LAYOUT);
/** Dos triángulos por cara. */
const FACE_INDICES = 6;

/**
 * Lo que se ve al cortar la cuerda de través.
 * @typedef {Object} Section
 * @property {{at: number[], normal: number[]}[]} points — en sentido antihorario: lugar, en radios, y normal
 * @property {number[][]} faces — pares de puntos: cada uno, extendido a lo largo de la cuerda, es una cara
 */

/**
 * Dónde se puede pintar. La del tubo, que es igual de todos lados, es la que mira a la cámara; la de una cinta está
 * fija.
 * @typedef {Object} Face
 * @property {number} reach — hasta dónde se puede pintar a cada lado de su medio, en lados
 * @property {number} strips — en cuántas tiras se corta a lo ancho para seguir su forma
 * @property {number[]} [eye] — en el tubo, desde dónde se mira
 * @property {number[]} [center] — en la cinta, el medio de la cara, en radios sobre la sección
 * @property {number[]} [normal] — ídem, hacia dónde mira
 */

/** Lo que se ve bien de frente en un tubo, hacia cada lado: en radianes. */
const FRONT = 1;
/** Tiras con que se pinta ese ancho. */
const FRONT_STRIPS = 6;
/** Más cerca de un anillo que esto, en anillos, está sobre él: es el margen del redondeo. */
const ON_RING = 1e-9;
/** Por debajo de esto, 1 + el coseno entre dos tangentes es cero: van en sentidos opuestos. */
const OPPOSITE = 1e-9;

/** @param {number} sides @returns {Section} */
const round = (sides) => Object.freeze({
    points: Array.from({length: sides}, (_, s) => {
        const angle = 2 * Math.PI * s / sides, at = [Math.cos(angle), Math.sin(angle)];
        return {at, normal: at};
    }),
    faces: Array.from({length: sides}, (_, s) => [s, (s + 1) % sides]),
});
const ROUND = round(SIDES);
/** La del tubo cuando se está adentro. */
export const INNER_ROUND = round(INNER_SIDES);

export class TubeMesh {
    /**
     * @param {import('../core/knots/knot.js').Knot} knot
     * @param {Section} [section]
     */
    constructor(knot, section = ROUND) {
        this._knot = knot;
        this.section = section;
        /** Los puntos de la sección, seguidos: lugar y normal, xy de cada uno. Se recorren en cada anillo. */
        this._outline = Float64Array.from(section.points.flatMap(({at, normal}) => [...at, ...normal]));
        const rings = knot.vertexCount * SUBDIVISIONS;
        // Uno más por componente: el de cierre repite el primero con avance 1. Si el último tramo volviera al
        // avance 0, el color a lo largo pasaría por todos los tonos en ese solo tramo
        const emitted = rings + knot.components.length;
        this.vertices = new Float32Array(emitted * section.points.length * VERTEX_FLOATS);
        this.indices = buildIndices(knot, rings, section);
        this._path = new Float64Array(3 * rings);
        this._normal = new Float64Array(3 * rings);
        this._tangent = new Float64Array(3 * rings);
        /** El del último update(), en lados. */
        this._radius = 0;
    }

    /** Largo de cada cuerda, en lados. @returns {number[]} */
    get lengths() {
        return this._knot.components.map(({count}) => count);
    }

    /**
     * Las caras donde pintar.
     * @param {number[]} eye — desde dónde se mira
     * @returns {Face[]}
     */
    faces(eye) {
        return [{eye, reach: FRONT * this._radius, strips: FRONT_STRIPS}];
    }

    /**
     * Un punto sobre una cara, y hacia dónde mira ahí la superficie.
     * @param {number} component
     * @param {number} advance — desde el primer vértice, en lados; más de una vuelta sigue por donde continúe la cara
     * @param {Face} face
     * @param {number} across — desde el medio de la cara, a lo ancho, en lados
     * @param {number} lift — separación de la cara, en lados
     * @returns {number[]} xyz del punto, y xyz de la normal
     */
    on(component, advance, face, across, lift) {
        const {start, count} = this._knot.components[component], rings = count * SUBDIVISIONS;
        const ring = Math.floor(advance * SUBDIVISIONS + ON_RING), t = advance * SUBDIVISIONS - ring;
        const onRing = (k) => {
            const lap = Math.floor(k / rings);
            return this._onRing(3 * (start * SUBDIVISIONS + k - lap * rings), lap, face, across, lift);
        };
        const from = onRing(ring);
        // Lo pintado se corta en los anillos: casi siempre alcanza con uno
        if (t < ON_RING) return from;
        const to = onRing(ring + 1);
        return from.map((v, c) => (1 - t) * v + t * to[c]);
    }

    /**
     * Lo mismo, sobre un anillo.
     * @param {number} o — dónde empieza su xyz
     * @param {number} _lap — cuántas vueltas se dieron antes; al tubo no le importa
     * @param {Face} face
     * @param {number} across
     * @param {number} lift
     */
    _onRing(o, _lap, {eye}, across, lift) {
        const at = [...this._path.subarray(o, o + 3)], tangent = [...this._tangent.subarray(o, o + 3)];
        const front = [0, 0, 0], angle = across / this._radius, reach = this._radius + lift;
        perpendicular(eye.map((v, c) => v - at[c]), 0, tangent, 0, front, 0);
        const side = cross(tangent, front);
        const normal = front.map((v, c) => Math.cos(angle) * v + Math.sin(angle) * side[c]);
        return [...at.map((v, c) => v + reach * normal[c]), ...normal];
    }

    /**
     * Un punto en el medio de la cuerda.
     * @param {number} component
     * @param {number} advance — desde el primer vértice, en lados; puede ser más de una vuelta, o negativo
     * @returns {number[]} xyz
     */
    center(component, advance) {
        const {start, count} = this._knot.components[component], rings = count * SUBDIVISIONS;
        const ring = Math.floor(advance * SUBDIVISIONS), t = advance * SUBDIVISIONS - ring;
        const [a, b] = [ring, ring + 1].map((k) => 3 * (start * SUBDIVISIONS + (k % rings + rings) % rings));
        return [0, 1, 2].map((c) => (1 - t) * this._path[a + c] + t * this._path[b + c]);
    }

    /**
     * Los índices ordenados para dibujarla translúcida: del tramo más lejano al más cercano. Alcanza con ordenar los
     * tramos entre anillos, que son convexos: en cada uno, las caras que miran al ojo no se tapan entre sí.
     * @param {number[]} eye — desde dónde se mira
     */
    farthestFirst([ex, ey, ez]) {
        const p = this._path, size = this.section.faces.length * FACE_INDICES;
        const distance = Float32Array.from({length: p.length / 3}, (_, k) => (
            (p[3 * k] - ex) ** 2 + (p[3 * k + 1] - ey) ** 2 + (p[3 * k + 2] - ez) ** 2));
        const sorted = new Uint32Array(this.indices.length);
        farthestOrder(distance).forEach((ring, k) => {
            sorted.set(this.indices.subarray(ring * size, (ring + 1) * size), k * size);
        });
        return sorted;
    }

    /**
     * Los índices de una sola cuerda, del tramo más cercano al más lejano.
     * @param {number} component
     * @param {number[]} eye — desde dónde se mira
     */
    nearestFirst(component, eye) {
        const {start, count} = this._knot.components[component], size = this.section.faces.length * FACE_INDICES;
        const from = start * SUBDIVISIONS, rings = count * SUBDIVISIONS, sorted = new Uint32Array(rings * size);
        const distance = Float32Array.from({length: rings}, (_, k) => (
            eye.reduce((sum, v, c) => sum + (this._path[3 * (from + k) + c] - v) ** 2, 0)));
        farthestOrder(distance).reverse().forEach((ring, k) => {
            sorted.set(this.indices.subarray((from + ring) * size, (from + ring + 1) * size), k * size);
        });
        return sorted;
    }

    /**
     * Rehace los vértices con las posiciones actuales del nudo.
     * @param {number} radius — del tubo, en lados
     * @param {Float64Array|null} [values] — de cada vértice del nudo, −1..1, para la escala de color; null: todos 0
     * @param {number} [shown] — la parte de la primera cuerda que se ve, 0..1: con menos de 1, tiene puntas
     */
    update(radius, values = null, shown = 1) {
        this._radius = radius;
        smoothCurve(this._knot, SUBDIVISIONS, this._path, this._tangent);
        this._knot.components.forEach(({start, count}, c) => {
            const from = start * SUBDIVISIONS, rings = count * SUBDIVISIONS;
            this._transport(from, rings);
            this._emit(from, rings, c, radius, this._twistOf(c, from, rings), values);
        });
        if (shown < 1) this._cut(radius, shown);
    }

    /**
     * Le hace puntas redondas a la primera cuerda, y esconde lo que sigue: sus anillos se juntan todos en un punto.
     * @param {number} radius — del tubo
     * @param {number} shown — de update()
     */
    _cut(radius, shown) {
        const {vertices: out, _path: p, _tangent: t} = this, [{count}] = this._knot.components;
        const rings = count * SUBDIVISIONS, length = shown * count, size = this.section.points.length;
        const end = this.center(0, length);
        for (let k = 0; k <= rings; k++) {
            const along = k / SUBDIVISIONS, inside = Math.min(along, length - along);
            if (inside >= radius) continue;
            // Media esfera: a esta altura, y con este ancho
            const height = 1 - Math.max(0, inside) / radius, width = Math.sqrt(1 - height ** 2);
            const isHidden = inside <= 0 && k > 0, o = 3 * (k % rings), side = along < length / 2 ? -1 : 1;
            for (let v = k * size * VERTEX_FLOATS; v < (k + 1) * size * VERTEX_FLOATS; v += VERTEX_FLOATS) {
                for (let c = 0; c < 3; c++) {
                    const normal = out[v + 3 + c];
                    out[v + c] = isHidden ? end[c] : p[o + c] + radius * width * normal;
                    out[v + 3 + c] = width * normal + height * side * t[o + c];
                }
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
        // Float64Array, como las normales: si se mezclan tipos, perpendicular() tarda el triple
        const axis = [0, 1, 2].reduce((a, b) => (Math.abs(t[first + b]) < Math.abs(t[first + a]) ? b : a));
        perpendicular(Float64Array.from(axisVector(axis)), 0, t, first, n, first);
        for (let o = first + 3; o < first + 3 * rings; o += 3) carry(n, o - 3, t, o - 3, o, n, o);
    }

    /**
     * Cuánto se tuerce una componente. Acá, lo justo para cerrar.
     * @param {number} component
     * @param {number} from — su primer anillo
     * @param {number} rings — cuántos tiene
     * @returns {{start: number, total: number}} ángulo del primer anillo, y lo que gira hasta volver a él, en radianes
     */
    _twistOf(component, from, rings) {
        return {start: 0, total: this._closingTwist(from, rings)};
    }

    /**
     * Ángulo entre el primer anillo y el último ya transportado hasta él.
     * @param {number} from — primer anillo de la componente
     * @param {number} rings — cuántos tiene
     */
    _closingTwist(from, rings) {
        const {_tangent: t, _normal: n} = this;
        const first = 3 * from, last = first + 3 * (rings - 1), carried = new Float64Array(3);
        carry(n, last, t, last, first, carried, 0);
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
     * @param {{start: number, total: number}} twist — de _twistOf()
     * @param {Float64Array|null} values — de update()
     */
    _emit(from, rings, component, radius, {start, total}, values) {
        const {_path: p, _tangent: t, _normal: n, vertices: out, _outline: outline} = this;
        // El de cierre se dibuja sobre el primero, ya con lo que le faltaba para cerrar
        const beyond = total - this._closingTwist(from, rings);
        // El ángulo avanza parejo: girar el de antes tarda mucho menos que calcular su seno y su coseno
        const stepCos = Math.cos(total / rings), stepSin = Math.sin(total / rings);
        let cos = Math.cos(start), sin = Math.sin(start);
        let v = (from + component) * this.section.points.length * VERTEX_FLOATS;
        for (let k = 0; k <= rings; k++) {
            const closing = k === rings, o = 3 * (closing ? from : from + k);
            const [bx, by, bz] = binormal(t, n, o), value = values ? this._valueAt(values, o / 3) : 0;
            if (closing) {
                cos = Math.cos(start + beyond);
                sin = Math.sin(start + beyond);
            }
            const ax = cos * n[o] + sin * bx, ay = cos * n[o + 1] + sin * by, az = cos * n[o + 2] + sin * bz;
            const cx = cos * bx - sin * n[o], cy = cos * by - sin * n[o + 1], cz = cos * bz - sin * n[o + 2];
            const x = p[o], y = p[o + 1], z = p[o + 2], advance = k / rings;
            for (let s = 0; s < outline.length; s += 4) {
                const a = outline[s], b = outline[s + 1], na = outline[s + 2], nb = outline[s + 3];
                out[v++] = x + radius * (a * ax + b * cx);
                out[v++] = y + radius * (a * ay + b * cy);
                out[v++] = z + radius * (a * az + b * cz);
                out[v++] = na * ax + nb * cx;
                out[v++] = na * ay + nb * cy;
                out[v++] = na * az + nb * cz;
                out[v++] = advance;
                out[v++] = component;
                out[v++] = value;
            }
            [cos, sin] = [cos * stepCos - sin * stepSin, sin * stepCos + cos * stepSin];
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
 * @param {Section} section
 */
function buildIndices(knot, rings, {points, faces}) {
    const indices = new Uint32Array(rings * faces.length * FACE_INDICES);
    let o = 0;
    knot.components.forEach(({start, count}, component) => {
        const from = start * SUBDIVISIONS + component, total = count * SUBDIVISIONS;
        for (let k = 0; k < total; k++) {
            const a = (from + k) * points.length, b = a + points.length;
            for (const [s, s2] of faces) {
                indices.set([a + s, a + s2, b + s, b + s, a + s2, b + s2], o);
                o += FACE_INDICES;
            }
        }
    });
    return indices;
}

/**
 * Escribe en out[o..] la parte unitaria del vector v[i..] perpendicular a la tangente t[at..].
 * @param {ArrayLike<number>} v — vectores, xyz de cada uno
 * @param {number} i — dónde empieza el vector en `v`
 * @param {ArrayLike<number>} t — tangentes unitarias, xyz de cada una
 * @param {number} at — dónde empieza la tangente en `t`
 * @param {number[]|Float64Array|Float32Array} out
 * @param {number} o — dónde escribir en `out`
 */
function perpendicular(v, i, t, at, out, o) {
    const vx = v[i], vy = v[i + 1], vz = v[i + 2], tx = t[at], ty = t[at + 1], tz = t[at + 2];
    const dot = vx * tx + vy * ty + vz * tz, x = vx - dot * tx, y = vy - dot * ty, z = vz - dot * tz;
    // Math.hypot tarda varias veces más, y esto se pide en cada anillo de cada cuadro
    const length = Math.sqrt(x * x + y * y + z * z) || 1;
    out[o] = x / length;
    out[o + 1] = y / length;
    out[o + 2] = z / length;
}

/**
 * Escribe en out[o..] la normal n[i..] de un anillo, llevada a otro con el giro más corto entre sus tangentes. Con solo
 * sacarle lo que tiene de la otra tangente se desviaría un poco, según hacia dónde mire: al girar el nudo cambia desde
 * qué eje se empieza, y la cinta se correría de golpe.
 * @param {Float64Array} n — normales unitarias, xyz de cada una
 * @param {number} i — dónde empieza la del primer anillo
 * @param {Float64Array} t — tangentes unitarias, xyz de cada una
 * @param {number} from — dónde empieza la del primer anillo
 * @param {number} to — ídem, la del otro
 * @param {Float64Array} out
 * @param {number} o — dónde escribir en `out`
 */
function carry(n, i, t, from, to, out, o) {
    const nx = n[i], ny = n[i + 1], nz = n[i + 2], tx = t[to], ty = t[to + 1], tz = t[to + 2];
    const sx = t[from] + tx, sy = t[from + 1] + ty, sz = t[from + 2] + tz;
    // 1 + coseno del ángulo entre las dos. Si son opuestas, la misma normal ya es perpendicular
    const reach = sx * tx + sy * ty + sz * tz;
    const part = reach > OPPOSITE ? (nx * tx + ny * ty + nz * tz) / reach : 0;
    out[o] = nx - part * sx;
    out[o + 1] = ny - part * sy;
    out[o + 2] = nz - part * sz;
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
