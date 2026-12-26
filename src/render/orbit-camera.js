/**
 * OrbitCamera — Cámara que gira alrededor del origen, donde está el centro del nudo.
 *
 * Sigue el tamaño del nudo mientras el usuario no cambie el zoom: un nudo que se abre al
 * relajarse no se sale de la vista.
 */

import {DEGREE} from '../core/geometry/rotation.js';
import {approach} from '../core/pace.js';
import {Camera} from './camera.js';

const FOV = 35 * DEGREE;
const INITIAL = Object.freeze({yaw: 0.75, pitch: 0.5, distance: 50});
const MAX_PITCH = Math.PI / 2 - 0.01;
const FIT_MARGIN = 1.12;
/** Fracción de la diferencia que se corrige por cuadro al seguir el tamaño. */
const FOLLOW = 0.08;
/** Lo que se dibuja, en distancias al centro. */
const CLIP = Object.freeze({near: 0.02, far: 4});
/** Lo de atrás se funde con el fondo: desde dónde, en radios hacia la cámara. Termina a un radio del centro. */
const VEIL_START = 0.3;
const ZOOM_RANGE = Object.freeze([3, 400]);

export class OrbitCamera extends Camera {
    constructor() {
        super(FOV);
        this.distance = INITIAL.distance;
        this.recenter();
    }

    /** Se puede tomar la cuerda. */
    get canGrab() {
        return true;
    }

    /** @returns {import('./camera.js').Basis} */
    get basis() {
        const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
        return {right: [cy, 0, -sy], up: [-sy * sp, cp, -cy * sp], back: [sy * cp, sp, cy * cp]};
    }

    get eye() {
        return this.basis.back.map((v) => v * this.distance);
    }

    get clip() {
        return {near: CLIP.near * this.distance, far: CLIP.far * this.distance};
    }

    /** @param {number} reach — radio del nudo @returns {number[]} dónde empieza y termina el velo, desde el ojo */
    veil(reach) {
        return [this.distance - VEIL_START * reach, this.distance + reach];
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
     * @param {number} [frames] — cuántos cuadros de 1/60 s pasaron
     */
    follow(radius, immediate = false, frames = 1) {
        if (!this._following) return;
        const halfAngle = Math.min(FOV / 2, Math.atan(Math.tan(FOV / 2) * this.aspect));
        const target = FIT_MARGIN * radius / Math.sin(halfAngle);
        this.distance += (immediate ? 1 : approach(FOLLOW, frames)) * (target - this.distance);
    }
}
