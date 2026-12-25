/**
 * Knot — Un nudo o enlace: una o más curvas cerradas poligonales.
 *
 * Todos los vértices van en un solo array plano `positions` (xyz), uno detrás de otro por
 * componente. La unidad de longitud es el lado: al construirse, cada lado mide cerca de 1,
 * así los parámetros de la relajación y el grosor no dependen del nudo.
 */

import {closedLength, resampleClosed, ropeCenter, smoothPoint} from '../geometry/curves.js';
import {rotateVectors} from '../geometry/rotation.js';

/** Mínimo de vértices de una componente: con menos no hay curva que relajar. */
export const MIN_VERTICES = 12;

/**
 * @typedef {Object} Component
 * @property {number} start — primer vértice
 * @property {number} count — cantidad de vértices
 */

export class Knot {
    /**
     * @param {Float64Array} positions — xyz por vértice
     * @param {Component[]} components — consecutivas y sin huecos
     */
    constructor(positions, components) {
        this.positions = positions;
        this.components = components;
        this.vertexCount = positions.length / 3;
        /** Por vértice: el siguiente y el anterior en su curva, y a qué componente pertenece. */
        this.next = new Int32Array(this.vertexCount);
        this.previous = new Int32Array(this.vertexCount);
        this.componentOf = new Int32Array(this.vertexCount);
        components.forEach(({start, count}, c) => {
            for (let k = 0; k < count; k++) {
                const i = start + k;
                this.next[i] = start + (k + 1) % count;
                this.previous[i] = start + (k + count - 1) % count;
                this.componentOf[i] = c;
            }
        });
    }

    /**
     * Reparte los vértices entre las curvas según su largo y escala para que el lado mida 1.
     * @param {import('../geometry/curves.js').Point[][]} curves
     * @param {number} vertexCount — total aproximado
     */
    static fromCurves(curves, vertexCount) {
        const lengths = curves.map(closedLength);
        const total = lengths.reduce((a, b) => a + b, 0);
        const scale = vertexCount / total;
        const components = [], coordinates = [];
        curves.forEach((curve, c) => {
            const count = Math.max(MIN_VERTICES, Math.round(vertexCount * lengths[c] / total));
            components.push({start: coordinates.length / 3, count});
            for (const point of resampleClosed(curve, count)) coordinates.push(...point.map((v) => v * scale));
        });
        const knot = new Knot(Float64Array.from(coordinates), components);
        knot.center();
        return knot;
    }

    /**
     * El mismo nudo con `factor` vértices por cada uno, sobre la curva suave.
     * @param {number} factor
     */
    refined(factor) {
        const positions = new Float64Array(factor * this.positions.length);
        for (let i = 0; i < this.vertexCount; i++) {
            for (let k = 0; k < factor; k++) smoothPoint(this, i, k / factor, positions, 3 * (factor * i + k));
        }
        const components = this.components.map(({start, count}) => ({start: factor * start, count: factor * count}));
        return new Knot(positions, components);
    }

    clone() {
        return new Knot(this.positions.slice(), this.components);
    }

    /**
     * Las demás cuerdas, donde están.
     * @param {number} component — la que se quita
     */
    without(component) {
        const kept = this.components.filter((_, c) => c !== component), components = [];
        const positions = new Float64Array(3 * kept.reduce((sum, {count}) => sum + count, 0));
        let first = 0;
        for (const {start, count} of kept) {
            positions.set(this.positions.subarray(3 * start, 3 * (start + count)), 3 * first);
            components.push({start: first, count});
            first += count;
        }
        return new Knot(positions, components);
    }

    /** Su imagen en el espejo. */
    mirrored() {
        return new Knot(this.positions.map((v, i) => (i % 3 === 0 ? -v : v)), this.components);
    }

    /** El centro de la cuerda, xyz. */
    get middle() {
        return ropeCenter(this.positions, this.next);
    }

    /** Lleva el centro de la cuerda al origen. */
    center() {
        this.move(this.middle.map((v) => -v));
    }

    /** @param {number[]} offset — xyz */
    move(offset) {
        const p = this.positions;
        for (let i = 0; i < p.length; i++) p[i] += offset[i % 3];
    }

    /** Gira alrededor del origen. @param {number[]} axis — unitario @param {number} angle — radianes */
    rotate(axis, angle) {
        rotateVectors(this.positions, axis, angle);
    }

    /** Distancia de un punto, o del origen, al vértice más lejano. @param {number[]} [from] — xyz */
    radius([x, y, z] = [0, 0, 0]) {
        const p = this.positions;
        let max = 0;
        for (let i = 0; i < p.length; i += 3) {
            max = Math.max(max, (p[i] - x) ** 2 + (p[i + 1] - y) ** 2 + (p[i + 2] - z) ** 2);
        }
        return Math.sqrt(max);
    }

    length() {
        const p = this.positions;
        let total = 0;
        for (let i = 0; i < this.vertexCount; i++) {
            const a = 3 * i, b = 3 * this.next[i];
            total += Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]);
        }
        return total;
    }
}
