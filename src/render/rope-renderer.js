/** RopeRenderer — Dibuja en WebGL2 las cuerdas de un nudo práctico y su poste. No conoce la simulación ni la página. */

import {createProgram, describeAttributes, fitCanvas, lightOf} from './gl-program.js';
import {ROPE_LAYOUT, RopeMesh} from './rope-mesh.js';
import {ROPE_FRAGMENT_SHADER, ROPE_VERTEX_SHADER} from './rope-shaders.js';

/**
 * @typedef {Object} RopeStyle
 * @property {number[]} background — RGB 0..1
 * @property {number[][]} tensions — ídem: floja, a medias y tirante
 * @property {number[]} stripe — ídem, de la línea pintada
 * @property {number[]} post — ídem, del poste
 * @property {number} fullTension — la que se pinta con el último color
 */

export class RopeRenderer {
    /** @param {HTMLCanvasElement} canvas */
    constructor(canvas) {
        this.canvas = canvas;
        const gl = canvas.getContext('webgl2', {antialias: true, alpha: false});
        if (!gl) throw new Error('WebGL2 no disponible');
        this._gl = gl;
        this._mesh = null;
        this._createResources();
        canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
        canvas.addEventListener('webglcontextrestored', () => {
            this._createResources();
            if (this._mesh) this._upload();
        });
    }

    /**
     * @param {import('../core/rope/rope.js').Rope} rope
     * @param {number} post — radio; 0: no hay
     * @param {number[]} center — de lo que se mira
     */
    setRope(rope, post, center) {
        this._mesh = new RopeMesh(rope, post, center);
        this._striped = rope.twists;
        this._upload();
    }

    /**
     * @param {import('./orbit-camera.js').OrbitCamera} camera
     * @param {RopeStyle} style
     */
    render(camera, style) {
        const gl = this._gl, {program, uniforms: u} = this._program;
        if (!this._mesh || gl.isContextLost()) return;
        camera.aspect = fitCanvas(this.canvas);
        this._mesh.update(style.fullTension);
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.clearColor(...style.background, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.useProgram(program);
        gl.bindVertexArray(this._vertexArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, this._vertexBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this._mesh.vertices);
        gl.uniformMatrix4fv(u.uViewProjection, false, camera.viewProjection);
        gl.uniform3fv(u.uEye, camera.eye);
        gl.uniform3fv(u.uLight, lightOf(camera));
        gl.uniform3fv(u.uTensions, style.tensions.flat());
        gl.uniform3fv(u.uStripe, style.stripe);
        gl.uniform3fv(u.uPost, style.post);
        gl.uniform1i(u.uStriped, this._striped ? 1 : 0);
        gl.drawElements(gl.TRIANGLES, this._mesh.indices.length, gl.UNSIGNED_INT, 0);
    }

    _upload() {
        const gl = this._gl;
        gl.bindVertexArray(this._vertexArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, this._vertexBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, this._mesh.vertices.byteLength, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this._indexBuffer);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this._mesh.indices, gl.STATIC_DRAW);
    }

    _createResources() {
        const gl = this._gl;
        this._program = createProgram(gl, ROPE_VERTEX_SHADER, ROPE_FRAGMENT_SHADER);
        this._vertexArray = gl.createVertexArray();
        this._vertexBuffer = gl.createBuffer();
        this._indexBuffer = gl.createBuffer();
        gl.bindVertexArray(this._vertexArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, this._vertexBuffer);
        describeAttributes(gl, ROPE_LAYOUT);
    }
}
