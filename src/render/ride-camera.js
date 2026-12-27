/**
 * RideCamera — Cámara que viaja detrás de la canica. Por la cinta, como quien camina por esa cara: arriba es hacia
 * donde mira la superficie, y si hay una sola cara, después de una vuelta está del otro lado. O por adentro de la
 * cuerda, o por encima de las cuentas: son iguales de todos lados, y ahí no gira sobre sí misma.
 *
 * Mira hacia un punto de más adelante y gira de a poco: con la dirección justa de cada anillo se sacudiría. Cuánto más
 * adelante se elige: con 0 mira a la canica, sin demora, y así no se mueve del centro.
 */

import {DEGREE} from '../core/geometry/rotation.js';
import {cross, dot, unit} from '../core/geometry/vectors.js';
import {Camera} from './camera.js';
import {BEAD_MARBLE_RADIUS, marbleCenter, marbleHeight, roomFor} from './marble.js';
import {RopeShape} from './rope-shape.js';

/** Más abierta que la que mira el nudo de lejos: de cerca, con menos no se ve hacia dónde se va. */
const FOV = 65 * DEGREE;
/**
 * Por la cinta, altura sobre el centro de la canica, para pasar por encima, y la del punto al que mira, sobre el medio
 * de la cinta. En medios anchos, hasta donde la canica deja de crecer: ver roomFor().
 */
const EYE_RISE = 0.86, TARGET_HEIGHT = 0.6;
/** Por las cuentas, lo que pasa por encima de la canica, en lados. */
const CLEARANCE = 0.8;
/** De la canica al punto al que mira, en lados: por defecto, y como mínimo si se va encima de ella o en su lugar. */
export const LOOK_AHEAD = 5;
const LEAST_AHEAD = 2;
/** Del ojo a la canica, en lados: por defecto, y la mayor posible. Con 0 va encima de ella, o en su lugar. */
export const RIDE_DISTANCE = 4;
const MAX_DISTANCE = 12;
/** Lo mínimo que se aleja al salir de encima de la canica, y desde cuánto más atrás se la puede mirar, en lados. */
const FIRST_STEP = 0.5;
/** En cuántos segundos alcanza la mayor parte de un giro, o de cambiar adónde mira. */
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
        /** Cuánto más adelante de la canica mira, en lados. Con 0 la tiene siempre en el centro. */
        this.lookAhead = LOOK_AHEAD;
        /** Del ojo a la canica, en lados, sin importar el ancho de la cinta. En las curvas varía: va por la cuerda. */
        this.distance = RIDE_DISTANCE;
        /** Lo que va detrás de la canica a lo largo de la cuerda: lo que queda de la distancia, sin la altura. */
        this.behind = RIDE_DISTANCE;
        /** Avisa que zoom() cambió la distancia. @type {(distance: number) => void} */
        this.onZoom = () => undefined;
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

    /** Deja de mirar hacia un costado. La distancia se conserva: es una opción. */
    recenter() {
        this._yaw = this._pitch = 0;
    }

    /** Olvida hacia dónde iba: en el próximo cuadro se orienta de una vez. */
    restart() {
        /** Cómo va por la cuerda, girando de a poco. Si no mira a la canica, es también hacia donde mira. */
        this._course = {forward: [0, 0, -1], up: [0, 1, 0]};
        this._heading = this._course;
        /** Hacia dónde tendería a ir y a mirar, en el último cuadro, sin demora. */
        this._aim = this._course;
        this._straight = this._course.forward;
        /** Adónde miraba, en lados desde la canica. */
        this._lookedAhead = this.lookAhead;
        /** Demora que queda por haber cambiado adónde mira: recién después puede mirar justo. 0..1 */
        this._settling = 0;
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
        const distance = Math.max(FIRST_STEP, this.distance) * factor;
        this.distance = distance < FIRST_STEP ? 0 : Math.min(MAX_DISTANCE, distance);
        this.onZoom(this.distance);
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
        const {component} = this, before = this._course, isRibbon = shape === RopeShape.RIBBON;
        const lift = shape === RopeShape.BEADS ? BEAD_MARBLE_RADIUS * radius + CLEARANCE : 0;
        const rise = isRibbon ? EYE_RISE * roomFor(radius) : lift;
        this.behind = Math.sqrt(Math.max(0, this.distance ** 2 - rise ** 2));
        // Sin una cara por la que ir, arriba sigue siendo lo que era
        const point = isRibbon
            ? (advance, height) => mesh.on(component, advance, mesh.track, 0, height)
            : (advance) => [...mesh.center(component, advance).map((v, c) => v + lift * before.up[c]), ...before.up];
        const targetHeight = TARGET_HEIGHT * roomFor(radius);
        const eye = point(travelled - this.behind, isRibbon ? marbleHeight(mesh, radius) + rise : 0);
        const target = point(travelled + LOOK_AHEAD, targetHeight);
        this.eye = eye.slice(0, 3);
        const aim = {forward: unit(target.slice(0, 3).map((v, c) => v - this.eye[c])), up: eye.slice(3)};
        // En las otras formas `up` es el de antes: no persigue nada
        const last = this._fresh ? aim : {forward: this._aim.forward, up: isRibbon ? this._aim.up : aim.up};
        const [forward, up] = ['forward', 'up'].map((name) => (
            this._fresh ? aim[name] : chase(before[name], last[name], aim[name], seconds / TURN_TIME)));
        this._aim = aim;
        this._course = upright(forward, up) ?? before;
        this._look((ahead, share) => toward(marbleCenter(mesh, shape, radius, component, travelled + ahead),
            point(travelled + ahead, targetHeight), share), seconds);
        this._fresh = false;
    }

    /**
     * Mira a donde se eligió, sin cambiar el rumbo: la altura sobre las cuentas sale de ahí.
     * @param {(ahead: number, share: number) => number[]} pointAt — el punto que está `ahead` lados más adelante de la
     *   canica: con `share` 0, a la altura de su centro; con 1, a la de siempre
     * @param {number} seconds — desde el cuadro anterior
     */
    _look(pointAt, seconds) {
        // Encima de la canica, o en su lugar, no hay hacia dónde mirarla
        const ahead = this.behind >= FIRST_STEP ? this.lookAhead : Math.max(LEAST_AHEAD, this.lookAhead);
        this._settling = ahead === this._lookedAhead ? this._settling * Math.exp(-seconds / TURN_TIME) : 1;
        this._lookedAhead = ahead;
        const share = Math.min(1, ahead / LOOK_AHEAD), delay = TURN_TIME * Math.max(share, this._settling);
        const straight = unit(pointAt(ahead, share).slice(0, 3).map((v, c) => v - this.eye[c]));
        const forward = this._fresh || delay < ALIGNED ? straight
            : chase(this._heading.forward, this._straight, straight, seconds / delay);
        this._straight = straight;
        this._heading = upright(forward, this._course.up) ?? this._heading;
    }
}

/**
 * Persigue de a poco algo que se mueve parejo durante el cuadro. Si se supusiera que salta al final, lo que queda por
 * alcanzar dependería de cuánto dura cada cuadro, y con cuadros desparejos la vista temblaría.
 * @param {number[]} current — dónde estaba
 * @param {number[]} from — dónde estaba lo que persigue
 * @param {number[]} to — ídem, ahora
 * @param {number} time — lo que duró el cuadro, en demoras
 */
function chase(current, from, to, time) {
    if (time <= 0) return current;
    const kept = Math.exp(-time), mean = (1 - kept) / time;
    return current.map((v, c) => kept * v + (mean - kept) * from[c] + (1 - mean) * to[c]);
}

/**
 * Un punto entre dos, o una dirección, sin llevarla a largo 1.
 * @param {number[]} from
 * @param {number[]} to
 * @param {number} part — 0..1
 */
const toward = (from, to, part) => from.map((v, c) => v + part * (to[c] - v));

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
