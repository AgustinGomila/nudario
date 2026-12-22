/**
 * KnotRenderer — Dibuja la escena en WebGL2: el nudo como tubo y, si hay, las paredes.
 *
 * No conoce la simulación ni la interfaz: recibe el nudo, la cámara y un estilo por cuadro.
 */

import {createProgram} from './gl-program.js';
import {RoomRenderer} from './room-renderer.js';
import {setStrandColor} from './strand-color.js';
import {SurfaceRenderer} from './surface-renderer.js';
import {TubeMesh, VERTEX_FLOATS} from './tube-mesh.js';
import {FRAGMENT_SHADER, VERTEX_SHADER} from './tube-shaders.js';

const MAX_PIXEL_RATIO = 2;
/** En 4D la superficie puede irse al infinito: se desvanece entre estas distancias, en radios del nudo. */
const SURFACE_FADE = Object.freeze([1.3, 2.6]);
const LIGHT = Object.freeze([-0.35, 0.75, 0.56]);   // relativa a la cámara: derecha, arriba, atrás

/**
 * @typedef {Object} KnotStyle
 * @property {number} radius — del tubo, en lados
 * @property {boolean} colorAlong — color a lo largo de la curva en lugar de por componente
 * @property {number[][]} colors — RGB 0..1 por componente
 * @property {number[][]} arcColors — ídem, los tres del coloreo de los diagramas
 * @property {number[]} arrow — RGB 0..1 de las flechas sobre los diagramas
 * @property {number[][]} signColors — ídem, cruce positivo y negativo
 * @property {number[]} background — RGB 0..1
 * @property {number[]} wall — RGB 0..1 de las paredes
 * @property {number[]} grid — ídem, de su cuadrícula
 * @property {number[][]} seifertColors — ídem, uno por cara de la superficie
 * @property {number} seifertOpacity — 0..1
 * @property {{point: number[], radius: number}|null} highlight
 */

export class KnotRenderer {
    /** @param {HTMLCanvasElement} canvas */
    constructor(canvas) {
        this.canvas = canvas;
        const gl = canvas.getContext('webgl2', {antialias: true, alpha: false});
        if (!gl) throw new Error('WebGL2 no disponible');
        this._gl = gl;
        this._knot = null;
        this._mesh = null;
        this._createResources();
        canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
        canvas.addEventListener('webglcontextrestored', () => {
            this._createResources();
            if (this._knot) this.setKnot(this._knot);
        });
    }

    /** @param {import('../core/knots/knot.js').Knot} knot */
    setKnot(knot) {
        const gl = this._gl;
        this._knot = knot;
        this._mesh = new TubeMesh(knot);
        gl.bindVertexArray(this._vertexArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, this._vertexBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, this._mesh.vertices.byteLength, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this._indexBuffer);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this._mesh.indices, gl.STATIC_DRAW);
    }

    /** Ajusta el lienzo a su tamaño en pantalla. @returns {number} proporción ancho / alto */
    resize() {
        const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
        const width = Math.max(1, Math.round(this.canvas.clientWidth * ratio));
        const height = Math.max(1, Math.round(this.canvas.clientHeight * ratio));
        if (this.canvas.width !== width || this.canvas.height !== height) {
            this.canvas.width = width;
            this.canvas.height = height;
        }
        return width / height;
    }

    /**
     * @param {import('./orbit-camera.js').OrbitCamera} camera
     * @param {KnotStyle} style
     * @param {import('./projection-room.js').ProjectionRoom|null} [room]
     * @param {{surface: {positions: Float32Array, normals: Float32Array, triangles: Uint32Array},
     *   frame: Float64Array}|null}
     *   [seifert] — la superficie y los ejes en que está
     */
    render(camera, style, room = null, seifert = null) {
        const gl = this._gl, {program, uniforms: u} = this._tube;
        if (!this._mesh || gl.isContextLost()) return;
        this._mesh.update(style.radius);

        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.clearColor(...style.background, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const viewProjection = camera.viewProjection;
        if (room) this._roomRenderer.render(room, this._knot, viewProjection, style);
        gl.enable(gl.DEPTH_TEST);
        gl.useProgram(program);
        gl.bindVertexArray(this._vertexArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, this._vertexBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this._mesh.vertices);

        const {right, up, back} = camera.basis;
        const light = [0, 1, 2].map((c) => LIGHT[0] * right[c] + LIGHT[1] * up[c] + LIGHT[2] * back[c]);
        gl.uniformMatrix4fv(u.uViewProjection, false, viewProjection);
        gl.uniform3fv(u.uEye, camera.eye);
        gl.uniform3fv(u.uLight, light);
        gl.uniform3fv(u.uBackground, style.background);
        setStrandColor(gl, u, style);
        gl.uniform4fv(u.uHighlight, style.highlight ? [...style.highlight.point, style.highlight.radius] : [0, 0, 0, 0]);
        const reach = this._knot.radius();
        gl.uniform2f(u.uDepthRange, camera.distance - 0.3 * reach, camera.distance + reach);
        gl.drawElements(gl.TRIANGLES, this._mesh.indices.length, gl.UNSIGNED_INT, 0);
        if (!seifert) return;
        this._surfaceRenderer.render(seifert.surface, {
            frame: seifert.frame, viewProjection, eye: camera.eye, light,
            opacity: style.seifertOpacity, colors: style.seifertColors,
            fade: SURFACE_FADE.map((v) => v * reach),
        });
    }

    _createResources() {
        const gl = this._gl;
        this._tube = createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
        this._roomRenderer = new RoomRenderer(gl);
        this._surfaceRenderer = new SurfaceRenderer(gl);
        this._vertexArray = gl.createVertexArray();
        this._vertexBuffer = gl.createBuffer();
        this._indexBuffer = gl.createBuffer();
        gl.bindVertexArray(this._vertexArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, this._vertexBuffer);
        [[0, 3, 0], [1, 3, 3], [2, 2, 6]].forEach(([location, size, offset]) => {
            gl.enableVertexAttribArray(location);
            gl.vertexAttribPointer(location, size, gl.FLOAT, false, 4 * VERTEX_FLOATS, 4 * offset);
        });
    }
}
