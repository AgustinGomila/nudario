/** SurfaceRenderer — Dibuja la superficie de Seifert, translúcida y con un color por cara. */

import {createProgram} from './gl-program.js';

const VERTEX_SHADER = `#version 300 es
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
uniform mat4 uViewProjection;
uniform mat3 uFrame;          // de los ejes del nudo a los de la escena
out vec3 vPosition;
out vec3 vNormal;
void main() {
    vPosition = uFrame * aPosition;
    vNormal = uFrame * aNormal;
    gl_Position = uViewProjection * vec4(vPosition, 1.0);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec3 vPosition;
in vec3 vNormal;
uniform vec3 uEye;
uniform vec3 uLight;
uniform vec3 uFront;
uniform vec3 uBack;
uniform float uOpacity;
uniform highp sampler2D uNearest;   // profundidad de la capa de adelante
uniform bool uDrawNearest;
out vec4 outColor;
void main() {
    float z = gl_FragCoord.z, slack = fwidth(z) + 1e-6;
    bool nearest = z <= texelFetch(uNearest, ivec2(gl_FragCoord.xy), 0).r + slack;
    if (nearest != uDrawNearest) discard;
    vec3 v = normalize(uEye - vPosition);
    vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
    float diffuse = 0.5 + 0.5 * dot(n, uLight);
    float specular = pow(max(dot(n, normalize(uLight + v)), 0.0), 40.0);
    vec3 color = (gl_FrontFacing ? uFront : uBack) * mix(0.5, 1.08, diffuse) + 0.18 * specular;
    // De canto se atraviesa más material: se ve menos lo de atrás
    float edge = 1.0 - abs(dot(n, v));
    outColor = vec4(color, mix(uOpacity, 1.0, 0.5 * uOpacity * edge * edge));
}`;

const DEPTH_SHADER = `#version 300 es
precision highp float;
void main() {}`;

/** Qué capas pinta cada pasada. */
const BEHIND = 0, NEAREST = 1;

/** Para ordenar los triángulos: juntos ocupan los 53 bits de un número entero exacto. */
const MAX_BITS = 2 ** 32 - 1, MAX_TRIANGLES = 2 ** 21;

export class SurfaceRenderer {
    /** @param {WebGL2RenderingContext} gl */
    constructor(gl) {
        this._gl = gl;
        this._program = createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
        this._depthProgram = createProgram(gl, VERTEX_SHADER, DEPTH_SHADER);
        this._framebuffer = gl.createFramebuffer();
        this._depth = null;
        this._size = '';
        this._vertexArray = gl.createVertexArray();
        this._indexBuffer = gl.createBuffer();
        gl.bindVertexArray(this._vertexArray);
        this._buffers = [0, 1].map((location) => {
            const buffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            gl.enableVertexAttribArray(location);
            gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 0, 0);
            return buffer;
        });
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this._indexBuffer);
        gl.bindVertexArray(null);
    }

    /**
     * Va después de lo opaco. Donde la superficie se atraviesa a sí misma, ordenar triángulos deja un borde dentado:
     * por eso la capa de adelante se separa por píxel y se pinta al final.
     * @param {import('../core/topology/seifert-surface.js').SeifertSurface} surface
     * @param {{frame: Float64Array, viewProjection: Float32Array, eye: number[], light: number[], opacity: number,
     *   colors: number[][]}} view — `frame`: los ejes en que está la superficie; `colors`: uno por cara
     */
    render(surface, {frame, viewProjection, eye, light, opacity, colors: [front, back]}) {
        const gl = this._gl, {program, uniforms: u} = this._program, count = surface.triangles.length;
        gl.useProgram(program);
        gl.uniformMatrix4fv(u.uViewProjection, false, viewProjection);
        gl.uniformMatrix3fv(u.uFrame, false, Float32Array.from(frame));
        gl.uniform3fv(u.uEye, eye);
        gl.uniform3fv(u.uLight, light);
        gl.uniform3fv(u.uFront, front);
        gl.uniform3fv(u.uBack, back);
        gl.uniform1f(u.uOpacity, opacity);
        gl.bindVertexArray(this._vertexArray);
        [surface.positions, surface.normals].forEach((data, i) => {
            gl.bindBuffer(gl.ARRAY_BUFFER, this._buffers[i]);
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
        });
        const own = [0, 1, 2].map((c) => eye[0] * frame[3 * c] + eye[1] * frame[3 * c + 1] + eye[2] * frame[3 * c + 2]);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, farthestFirst(surface, own), gl.STREAM_DRAW);

        this._drawDepth(count, viewProjection, frame);
        gl.useProgram(program);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this._depth);
        gl.uniform1i(u.uNearest, 0);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        for (const layer of [BEHIND, NEAREST]) {
            gl.uniform1i(u.uDrawNearest, layer);
            gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
        }
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.bindVertexArray(null);
    }

    /**
     * Deja en `_depth` la profundidad de la capa de adelante.
     * @param {number} count — índices a dibujar, de los que ya están cargados
     * @param {Float32Array} viewProjection
     * @param {Float64Array} frame — los ejes en que está la superficie
     */
    _drawDepth(count, viewProjection, frame) {
        const gl = this._gl, {program, uniforms: u} = this._depthProgram;
        const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight, size = `${width}x${height}`;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this._framebuffer);
        if (size !== this._size) {
            this._size = size;
            gl.deleteTexture(this._depth);
            this._depth = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, this._depth);
            gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, width, height);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            gl.bindTexture(gl.TEXTURE_2D, null);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this._depth, 0);
        }
        gl.useProgram(program);
        gl.uniformMatrix4fv(u.uViewProjection, false, viewProjection);
        gl.uniformMatrix3fv(u.uFrame, false, Float32Array.from(frame));
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
}

/**
 * Los triángulos ordenados del más lejano al más cercano: la transparencia depende del orden.
 * @param {{positions: Float32Array, triangles: Uint32Array}} surface
 * @param {number[]} eye — en los ejes de la superficie
 */
export function farthestFirst({positions: p, triangles}, [ex, ey, ez]) {
    const count = triangles.length / 3, distance = new Float32Array(count);
    for (let t = 0; t < count; t++) {
        let x = 0, y = 0, z = 0;
        for (let k = 0; k < 3; k++) {
            const i = 3 * triangles[3 * t + k];
            x += p[i];
            y += p[i + 1];
            z += p[i + 2];
        }
        distance[t] = (x / 3 - ex) ** 2 + (y / 3 - ey) ** 2 + (z / 3 - ez) ** 2;
    }
    // Los bits de un float positivo, leídos como entero, van en el mismo orden que él. Con el triángulo en las cifras
    // de abajo queda un solo número por triángulo, y ordenar números es mucho más rápido que comparar de a dos
    const bits = new Uint32Array(distance.buffer);
    const keys = Float64Array.from(bits, (v, t) => (MAX_BITS - v) * MAX_TRIANGLES + t).sort();
    const sorted = new Uint32Array(triangles.length);
    for (let k = 0; k < count; k++) {
        const t = 3 * (keys[k] % MAX_TRIANGLES);
        sorted[3 * k] = triangles[t];
        sorted[3 * k + 1] = triangles[t + 1];
        sorted[3 * k + 2] = triangles[t + 2];
    }
    return sorted;
}
