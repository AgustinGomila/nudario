/**
 * four-turn.js — Girar un nudo en cuatro dimensiones sin romperlo.
 *
 * El espacio se envuelve sobre una esfera de cuatro dimensiones (proyección estereográfica), se gira la esfera
 * y se vuelve a proyectar. Cada punto del espacio va a un solo punto, así que la cuerda nunca se atraviesa. La
 * perspectiva común no sirve: ve a la vez el frente y el dorso de la esfera, y ahí las hebras se superponen.
 *
 * El punto desde donde se proyecta recorre una recta, el eje. Lo que pasa cerca de él se agranda mucho: por eso
 * se elige el eje por donde el nudo deja más lugar.
 */

/** Radio de la esfera, en radios del nudo. */
const SPHERE = 0.7;
/** Desde cuántos radios del nudo se descarta la superficie, y paso para medir sus normales. */
const FAR = 6;
const NUDGE = 1e-3;
/** Direcciones y corrimientos (en radios del nudo) que se prueban para el eje. */
const DIRECTIONS = 150;
const OFFSETS = Object.freeze([0, 0.12, 0.24, 0.36]);
const OFFSET_ANGLES = 8;

/**
 * @typedef {Object} FourAxis
 * @property {number[]} center
 * @property {number[]} direction — unitaria
 * @property {number} clearance — distancia del eje al vértice más cercano
 */

/** El eje que pasa cerca del centro y más lejos de la cuerda. @param {Float64Array} positions @returns {FourAxis} */
export function widestAxis(positions, radius) {
    let best = {clearance: -1};
    for (let k = 0; k < DIRECTIONS; k++) {
        // Media esfera de Fibonacci: una recta no tiene sentido
        const z = (k + 0.5) / DIRECTIONS, r = Math.sqrt(1 - z * z), a = k * Math.PI * (3 - Math.sqrt(5));
        const direction = [r * Math.cos(a), r * Math.sin(a), z], [u, v] = perpendicular(direction);
        const flat = new Float64Array(2 * positions.length / 3);
        for (let i = 0, o = 0; i < positions.length; i += 3) {
            for (const e of [u, v]) flat[o++] = positions[i] * e[0] + positions[i + 1] * e[1] + positions[i + 2] * e[2];
        }
        for (const offset of OFFSETS) {
            for (let j = 0; j < (offset === 0 ? 1 : OFFSET_ANGLES); j++) {
                const t = 2 * Math.PI * j / OFFSET_ANGLES;
                const x = offset * radius * Math.cos(t), y = offset * radius * Math.sin(t);
                let nearest = Infinity;
                for (let i = 0; i < flat.length; i += 2) nearest = Math.min(nearest, (flat[i] - x) ** 2 + (flat[i + 1] - y) ** 2);
                if (nearest <= best.clearance) continue;
                best = {center: u.map((e, c) => x * e + y * v[c]), direction, clearance: nearest};
            }
        }
    }
    return {...best, clearance: Math.sqrt(best.clearance)};
}

export class FourTurn {
    /** @param {Float64Array} source — xyz por vértice, en reposo */
    constructor(source) {
        const {center, reach} = box(source);
        this._source = source;
        this._home = center;
        this._reach = reach;
        this.axis = widestAxis(source, reach);
        this._size = SPHERE * reach;
        this._zoom = 1;
        this._shift = [0, 0, 0];
        /** Los vértices girados, y cuánto se agrandó lo que rodea a cada uno. */
        this.positions = new Float64Array(source.length);
        this.scale = new Float64Array(source.length / 3);
        this.turn(0);
    }

    /**
     * Gira en el plano del eje y la cuarta dimensión. El tamaño en pantalla se mantiene.
     * @param {number} angle — radianes; con 0 o una vuelta entera queda como en reposo
     */
    turn(angle) {
        this._cos = Math.cos(angle);
        this._sin = Math.sin(angle);
        this._zoom = 1;
        this._shift = [0, 0, 0];
        this._map(this._source, this.positions, this.scale);
        const {center, reach} = box(this.positions);
        this._zoom = this._reach / reach;
        this._shift = center.map((v, c) => this._home[c] - this._zoom * v);
        for (let i = 0; i < this.positions.length; i++) {
            this.positions[i] = this._zoom * this.positions[i] + this._shift[i % 3];
        }
        for (let i = 0; i < this.scale.length; i++) this.scale[i] *= this._zoom;
    }

    /**
     * Lleva con el mismo giro una superficie apoyada en la cuerda en reposo. Lo que pasa por el infinito se quita.
     * @param {import('../topology/seifert-surface.js').SeifertSurface} surface
     * @returns {{positions: Float32Array, normals: Float32Array, triangles: Uint32Array}}
     */
    carry({positions, normals, triangles}) {
        const moved = new Float64Array(positions.length), tips = new Float64Array(positions.length);
        this._map(positions, moved);
        // La normal, por diferencias: el giro conserva los ángulos
        this._map(positions.map((v, i) => v + NUDGE * normals[i]), tips);
        const turned = new Float32Array(normals.length), limit = (FAR * this._reach) ** 2;
        const far = new Uint8Array(positions.length / 3);
        for (let i = 0; i < moved.length; i += 3) {
            const x = tips[i] - moved[i], y = tips[i + 1] - moved[i + 1], z = tips[i + 2] - moved[i + 2];
            const length = Math.hypot(x, y, z) || 1;
            turned[i] = x / length;
            turned[i + 1] = y / length;
            turned[i + 2] = z / length;
            far[i / 3] = moved[i] ** 2 + moved[i + 1] ** 2 + moved[i + 2] ** 2 < limit ? 0 : 1;
        }
        const kept = [];
        for (let i = 0; i < triangles.length; i += 3) {
            const a = triangles[i], b = triangles[i + 1], c = triangles[i + 2];
            if (!far[a] && !far[b] && !far[c]) kept.push(a, b, c);
        }
        return {positions: Float32Array.from(moved), normals: turned, triangles: Uint32Array.from(kept)};
    }

    _map(source, out, scale = null) {
        const {center, direction: [ux, uy, uz]} = this.axis, size = this._size, cos = this._cos, sin = this._sin;
        const zoom = this._zoom * size, [sx, sy, sz] = center.map((v, c) => this._zoom * v + this._shift[c]);
        for (let i = 0; i < source.length; i += 3) {
            const x = (source[i] - center[0]) / size, y = (source[i + 1] - center[1]) / size;
            const z = (source[i + 2] - center[2]) / size, s = x * x + y * y + z * z;
            // Sobre la esfera: 2(x, y, z)/(s + 1), y (s − 1)/(s + 1) en la cuarta dimensión
            const along = 2 * (x * ux + y * uy + z * uz), w = s - 1;
            const turned = along * cos - w * sin, height = along * sin + w * cos;
            const k = zoom / (s + 1 - height), push = turned - along;
            out[i] = k * (2 * x + push * ux) + sx;
            out[i + 1] = k * (2 * y + push * uy) + sy;
            out[i + 2] = k * (2 * z + push * uz) + sz;
            if (scale) scale[i / 3] = 2 * k / size;
        }
    }
}

/** Centro de la caja que lo contiene, y distancia de ahí al punto más lejano. */
function box(p) {
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.length; i++) {
        low[i % 3] = Math.min(low[i % 3], p[i]);
        high[i % 3] = Math.max(high[i % 3], p[i]);
    }
    const center = low.map((v, c) => (v + high[c]) / 2);
    let reach = 0;
    for (let i = 0; i < p.length; i += 3) {
        reach = Math.max(reach, Math.hypot(p[i] - center[0], p[i + 1] - center[1], p[i + 2] - center[2]));
    }
    return {center, reach};
}

function perpendicular([x, y, z]) {
    const u = Math.abs(z) < 0.9 ? [y, -x, 0] : [0, z, -y], length = Math.hypot(...u);
    const [a, b, c] = u.map((v) => v / length);
    return [[a, b, c], [y * c - z * b, z * a - x * c, x * b - y * a]];
}
