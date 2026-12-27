/**
 * Camera — Lo común a las cámaras: de su lugar (`eye`) y sus ejes (`basis`) salen la matriz para WebGL y las cuentas
 * entre el espacio y la pantalla.
 */

import {dot} from '../core/geometry/vectors.js';
import {multiply, perspective, view} from './matrix.js';

/**
 * @typedef {Object} Basis — ejes de la pantalla en el espacio, unitarios
 * @property {number[]} right
 * @property {number[]} up
 * @property {number[]} back — hacia quien mira
 */

export class Camera {
    /** @param {number} fov — ángulo vertical, en radianes */
    constructor(fov) {
        this.aspect = 1;
        this._fov = fov;
    }

    get viewProjection() {
        const {near, far} = this.clip;
        return multiply(perspective(this._fov, this.aspect, near, far), view(this.eye, this.basis));
    }

    /**
     * Punto del espacio a coordenadas de pantalla normalizadas.
     * @param {number[]} point — xyz
     * @returns {{x: number, y: number, depth: number}} x, y en −1..1 (y hacia arriba)
     */
    project(point) {
        const {right, up, back} = this.basis, {eye} = this, from = point.map((v, c) => v - eye[c]);
        const depth = -dot(from, back);
        const scale = 1 / (depth * Math.tan(this._fov / 2));
        return {x: dot(from, right) * scale / this.aspect, y: dot(from, up) * scale, depth};
    }

    /**
     * Cómo se ve en la pantalla algo apoyado en un plano del espacio.
     * @param {import('./projection-room.js').Sheet} sheet
     * @param {{width: number, height: number}} size — de la pantalla, en píxeles
     * @returns {number[]|null} matriz 4×4 por columnas, de los píxeles de la hoja a los de la pantalla, como la espera
     *   `matrix3d()`; null si su origen queda detrás del ojo
     */
    flatten({origin, across, down}, {width, height}) {
        const m = this.viewProjection;
        const [right, below, start] = [[...across, 0], [...down, 0], [...origin, 1]].map((v) => {
            const [x, y, , w] = [0, 1, 2, 3].map((row) => v.reduce((sum, k, c) => sum + m[4 * c + row] * k, 0));
            return [(x + w) * width / 2, (w - y) * height / 2, w];
        });
        const depth = start[2];
        if (depth <= 0) return null;
        return [right, below, null, start].flatMap((column) => (
            column ? [column[0], column[1], 0, column[2]].map((v) => v / depth) : [0, 0, 1, 0]));
    }

    /**
     * Inversa de project(): el punto que se ve en (x, y) a esa profundidad.
     * @param {number} x — −1..1
     * @param {number} y — −1..1, hacia arriba
     * @param {number} depth — distancia a la cámara, según hacia dónde mira
     */
    unproject(x, y, depth) {
        const {right, up, back} = this.basis, {eye} = this;
        const h = depth * Math.tan(this._fov / 2);
        return eye.map((v, c) => v + right[c] * x * h * this.aspect + up[c] * y * h - back[c] * depth);
    }
}
