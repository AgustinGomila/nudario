/**
 * OrbitCamera — Cámara que gira alrededor del origen, donde está el centro del nudo.
 *
 * Sigue el tamaño del nudo mientras el usuario no cambie el zoom: un nudo que se abre al
 * relajarse no se sale de la vista.
 */

import {DEGREE} from '../core/geometry/rotation.js';
import {multiply, perspective, view} from './matrix.js';

const FOV = 35 * DEGREE;
const INITIAL = Object.freeze({yaw: 0.75, pitch: 0.5, distance: 50});
const MAX_PITCH = Math.PI / 2 - 0.01;
const FIT_MARGIN = 1.12;
/** Fracción de la diferencia que se corrige por cuadro al seguir el tamaño. */
const FOLLOW = 0.08;
/** Lo que se dibuja, en distancias al centro. */
const CLIP = Object.freeze({near: 0.02, far: 4});
const ZOOM_RANGE = Object.freeze([3, 400]);

export class OrbitCamera {
    constructor() {
        this.aspect = 1;
        this.distance = INITIAL.distance;
        this.recenter();
    }

    /** Ejes de la pantalla en el espacio. */
    get basis() {
        const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
        return {right: [cy, 0, -sy], up: [-sy * sp, cp, -cy * sp], back: [sy * cp, sp, cy * cp]};
    }

    get eye() {
        return this.basis.back.map((v) => v * this.distance);
    }

    get viewProjection() {
        const projection = perspective(FOV, this.aspect, CLIP.near * this.distance, CLIP.far * this.distance);
        return multiply(projection, view(this.eye, this.basis));
    }

    /** Vuelve a la vista inicial y a seguir el tamaño. */
    recenter() {
        this.yaw = INITIAL.yaw;
        this.pitch = INITIAL.pitch;
        this._following = true;
    }

    /**
     * Gira alrededor del nudo.
     * @param {number} dYaw — radianes, hacia los costados
     * @param {number} dPitch — ídem, hacia arriba o abajo; no pasa de los polos
     */
    rotate(dYaw, dPitch) {
        this.yaw += dYaw;
        this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch + dPitch));
    }

    /**
     * Se acerca o se aleja, y deja de seguir el tamaño del nudo.
     * @param {number} factor — de la distancia: menos de 1 acerca
     */
    zoom(factor) {
        this._following = false;
        this.distance = Math.max(ZOOM_RANGE[0], Math.min(ZOOM_RANGE[1], this.distance * factor));
    }

    /**
     * Acerca la distancia a la que encuadra una esfera de este radio.
     * @param {number} radius
     * @param {boolean} [immediate]
     */
    follow(radius, immediate = false) {
        if (!this._following) return;
        const halfAngle = Math.min(FOV / 2, Math.atan(Math.tan(FOV / 2) * this.aspect));
        const target = FIT_MARGIN * radius / Math.sin(halfAngle);
        this.distance += (immediate ? 1 : FOLLOW) * (target - this.distance);
    }

    /**
     * Punto del espacio a coordenadas de pantalla normalizadas.
     * @param {number[]} point — xyz
     * @returns {{x: number, y: number, depth: number}} x, y en −1..1 (y hacia arriba)
     */
    project(point) {
        const {right, up, back} = this.basis;
        const along = (axis) => point[0] * axis[0] + point[1] * axis[1] + point[2] * axis[2];
        const depth = this.distance - along(back);
        const scale = 1 / (depth * Math.tan(FOV / 2));
        return {x: along(right) * scale / this.aspect, y: along(up) * scale, depth};
    }

    /**
     * Inversa de project(): el punto que se ve en (x, y) a esa profundidad.
     * @param {number} x — −1..1
     * @param {number} y — −1..1, hacia arriba
     * @param {number} depth — distancia a la cámara, según hacia dónde mira
     */
    unproject(x, y, depth) {
        const {right, up, back} = this.basis;
        const h = depth * Math.tan(FOV / 2);
        return [0, 1, 2].map((c) => right[c] * x * h * this.aspect + up[c] * y * h + back[c] * (this.distance - depth));
    }
}
