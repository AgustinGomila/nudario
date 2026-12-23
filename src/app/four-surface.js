/** FourSurface — La superficie de Seifert girando en cuatro dimensiones: rígida, junto con el nudo. */

export class FourSurface {
    constructor() {
        this._source = null;
        this._four = null;
    }

    /**
     * @param {import('../core/topology/seifert-surface.js').SeifertSurface} surface — la del nudo en reposo
     * @param {import('../core/geometry/four-turn.js').FourTurn} four
     * @returns {{positions: Float32Array, normals: Float32Array, triangles: Uint32Array}}
     */
    at(surface, four) {
        if (surface !== this._source || four !== this._four) {
            this._source = surface;
            this._four = four;
            this._lifted = four.lift(surface.positions);
            this._positions = new Float32Array(surface.positions.length);
            this._normals = new Float32Array(surface.positions.length);
        }
        four.project(this._lifted, this._positions);
        meshNormals(this._positions, surface.triangles, this._normals);
        return {positions: this._positions, normals: this._normals, triangles: surface.triangles};
    }
}

/**
 * Normal de cada vértice: el promedio de sus triángulos, según su área. El dibujo las hace unitarias.
 * @param {Float32Array} p — xyz por vértice
 * @param {Uint32Array} triangles
 * @param {Float32Array} normals — recibe xyz por vértice
 */
function meshNormals(p, triangles, normals) {
    normals.fill(0);
    for (let i = 0; i < triangles.length; i += 3) {
        const a = 3 * triangles[i], b = 3 * triangles[i + 1], c = 3 * triangles[i + 2];
        const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
        const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        for (const o of [a, b, c]) {
            normals[o] += nx;
            normals[o + 1] += ny;
            normals[o + 2] += nz;
        }
    }
}
