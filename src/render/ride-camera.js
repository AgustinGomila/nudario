/**
 * RideCamera — Cámara que viaja detrás de la canica. Por la cinta, como quien camina por esa cara: arriba es hacia
 * donde mira la superficie, y si hay una sola cara, después de una vuelta está del otro lado. O por adentro de la
 * cuerda, o por encima de las cuentas: son iguales de todos lados, y ahí no gira sobre sí misma.
 *
 * Mira hacia un punto de más adelante y gira de a poco: con la dirección justa de cada anillo se sacudiría.
 */

import {DEGREE} from '../core/geometry/rotation.js';
import {cross, dot, unit} from '../core/geometry/vectors.js';
import {Camera} from './camera.js';
import {BEAD_MARBLE_RADIUS} from './marble.js';
import {RopeShape} from './rope-shape.js';

/** Más abierta que la que mira el nudo de lejos: de cerca, con menos no se ve hacia dónde se va. */
const FOV = 65 * DEGREE;
/** Altura sobre el medio de la cinta, para pasar sobre la canica, y la del punto al que mira, en medios anchos. */
const EYE_HEIGHT = 1.6, TARGET_HEIGHT = 0.6;
/** Por las cuentas, lo que pasa por encima de la canica, en lados. */
const CLEARANCE = 0.8;
/** De la canica al punto al que mira, en lados. */
const AHEAD = 5;
/** Lo más atrás de la canica que puede ir, y dónde empieza, en lados. Con 0 va encima de ella, o en su lugar. */
const MAX_BEHIND = 12, START_BEHIND = 4;
/** Lo mínimo que se aleja al salir de encima de la canica, en lados. */
const FIRST_STEP = 0.5;
/** En cuántos segundos alcanza la mayor parte de un giro. */
const TURN_TIME = 0.2;
/** Lo que se puede mirar hacia arriba o abajo. */
const MAX_PITCH = 80 * DEGREE;
/** Lo que se dibuja, en lados. */
const CLIP = Object.freeze({near: 0.05, far: 1000});
/** Lo lejano se funde con el fondo: desde dónde y hasta dónde, en radios del nudo. */
const VEIL = Object.freeze([0.5, 3]);
/** Por debajo de esto, dos direcciones son casi la misma y no alcanzan para orientarse. */
const ALIGNED = 1e-3;

export class RideCamera extends Camera {
    constructor() {
        super(FOV);
        /** En qué cuerda va. */
        this.component = 0;
        this.eye = [0, 0, 0];
        this.restart();
        this.recenter();
    }

    /** No deja tomar la cuerda: arrastrar es mirar alrededor. */
    get canGrab() {
        return false;
    }

    get clip() {
        return CLIP;
    }

    /** Hacia dónde mira, con lo que se la giró a mano. @returns {import('./camera.js').Basis} */
    get basis() {
        const {forward, up} = this._heading, side = cross(forward, up);
        const cy = Math.cos(this._yaw), sy = Math.sin(this._yaw), cp = Math.cos(this._pitch),
            sp = Math.sin(this._pitch);
        const right = side.map((v, c) => cy * v - sy * forward[c]);
        const back = forward.map((v, c) => -cp * (cy * v + sy * side[c]) - sp * up[c]);
        return {right, up: cross(back, right), back};
    }

    /** @param {number} reach — radio del nudo @returns {number[]} dónde empieza y termina el velo, desde el ojo */
    veil(reach) {
        return VEIL.map((v) => v * reach);
    }

    /** Vuelve a mirar hacia adelante, desde la distancia inicial. */
    recenter() {
        this._yaw = this._pitch = 0;
        /** Lo que va detrás de la canica, en lados. */
        this.behind = START_BEHIND;
    }

    /** Olvida hacia dónde iba: en el próximo cuadro se orienta de una vez. */
    restart() {
        this._heading = {forward: [0, 0, -1], up: [0, 1, 0]};
        this._fresh = true;
    }

    /**
     * Mira hacia otro lado sin dejar de viajar.
     * @param {number} dYaw — radianes, hacia la derecha
     * @param {number} dPitch — ídem, hacia arriba
     */
    rotate(dYaw, dPitch) {
        this._yaw += dYaw;
        this._pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this._pitch + dPitch));
    }

    /**
     * Se acerca a la canica, hasta quedar encima, o se aleja.
     * @param {number} factor — de la distancia: menos de 1 acerca
     */
    zoom(factor) {
        const behind = Math.max(FIRST_STEP, this.behind) * factor;
        this.behind = behind < FIRST_STEP ? 0 : Math.min(MAX_BEHIND, behind);
    }

    /**
     * Pasa a otra cuerda.
     * @param {number} component
     */
    board(component) {
        this.component = component;
        this.restart();
    }

    /**
     * Se pone donde le toca.
     * @param {import('./ribbon-mesh.js').RibbonMesh|import('./tube-mesh.js').TubeMesh} mesh — ya actualizada
     * @param {string} shape — RopeShape: por la cinta, por adentro del tubo o por encima de las cuentas
     * @param {number} radius — de la cuerda, o medio ancho de la cinta, en lados
     * @param {number} travelled — lo que rodó la canica, en lados
     * @param {number} seconds — desde el cuadro anterior
     */
    follow(mesh, shape, radius, travelled, seconds) {
        const {component} = this, at = travelled - this.behind, before = this._heading;
        const lift = shape === RopeShape.BEADS ? BEAD_MARBLE_RADIUS * radius + CLEARANCE : 0;
        // Sin una cara por la que ir, arriba sigue siendo lo que era
        const point = shape === RopeShape.RIBBON
            ? (advance, height) => mesh.on(component, advance, mesh.track, 0, height * radius)
            : (advance) => [...mesh.center(component, advance).map((v, c) => v + lift * before.up[c]), ...before.up];
        const eye = point(at, EYE_HEIGHT), target = point(travelled + AHEAD, TARGET_HEIGHT);
        const turn = this._fresh ? 1 : 1 - Math.exp(-seconds / TURN_TIME);
        const toward = (from, to) => from.map((v, c) => v + turn * (to[c] - v));
        this.eye = eye.slice(0, 3);
        const forward = toward(before.forward, unit(target.slice(0, 3).map((v, c) => v - this.eye[c])));
        const up = toward(before.up, eye.slice(3));
        this._heading = upright(forward, up) ?? before;
        this._fresh = false;
    }
}

/**
 * Los dos unitarios, con `up` perpendicular a `forward`; null si no se puede.
 * @param {number[]} forward
 * @param {number[]} up
 */
function upright(forward, up) {
    if (Math.hypot(...forward) < ALIGNED) return null;
    const ahead = unit(forward), along = dot(up, ahead), rest = up.map((v, c) => v - along * ahead[c]);
    return Math.hypot(...rest) < ALIGNED ? null : {forward: ahead, up: unit(rest)};
}
