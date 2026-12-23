/** PieceRenderer — Dibuja muchas copias de una forma de knot-pieces.js, con el mismo sombreado que el tubo. */

import {createProgram, describeAttributes} from './gl-program.js';
import {PIECE_FLOATS, PIECE_LAYOUT, PieceShape, SHAPE_LAYOUT} from './knot-pieces.js';
import {FRAGMENT_SHADER} from './tube-shaders.js';
import {floatsOf} from './vertex-layout.js';

const VERTEX_SHADER = `#version 300 es
layout(location = 0) in vec2 aSide;      // alrededor del eje
layout(location = 1) in vec4 aProfile;   // radio, z, y la normal en esos dos
layout(location = 2) in vec3 aFrom;
layout(location = 3) in vec3 aTo;
layout(location = 4) in float aRadius;
layout(location = 5) in vec3 aCurve;     // avance 0..1, componente, valor −1..1
uniform mat4 uViewProjection;
out vec3 vPosition;
out vec3 vNormal;
out float vAdvance;
out float vValue;
flat out int vComponent;
void main() {
    vec3 along = aTo - aFrom;
    float len = max(length(along), 1e-6);
    vec3 axis = along / len;
    // Cualquier perpendicular sirve: la forma es redonda
    vec3 u = normalize(cross(axis, abs(axis.x) < 0.7 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
    vec3 side = aSide.x * u + aSide.y * cross(axis, u);
    vPosition = aFrom + aProfile.y * along + aRadius * aProfile.x * side;
    vNormal = aProfile.z / aRadius * side + aProfile.w / len * axis;
    vAdvance = aCurve.x;
    vValue = aCurve.z;
    vComponent = int(aCurve.y);
    gl_Position = uViewProjection * vec4(vPosition, 1.0);
}`;

export class PieceRenderer {
    /** @param {WebGL2RenderingContext} gl */
    constructor(gl) {
        this._gl = gl;
        /** Quien dibuja le pone los uniforms, que son los del tubo. */
        this.shader = createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
        this._pieceBuffer = gl.createBuffer();
        /** @type {Map<Float32Array, WebGLVertexArrayObject>} — por PieceShape */
        this._arrays = new Map(Object.values(PieceShape).map((shape) => {
            const array = gl.createVertexArray();
            gl.bindVertexArray(array);
            gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
            gl.bufferData(gl.ARRAY_BUFFER, shape, gl.STATIC_DRAW);
            describeAttributes(gl, SHAPE_LAYOUT);
            gl.bindBuffer(gl.ARRAY_BUFFER, this._pieceBuffer);
            describeAttributes(gl, PIECE_LAYOUT, true, SHAPE_LAYOUT.length);
            return [shape, array];
        }));
    }

    /**
     * Con `shader` en uso.
     * @param {Float32Array} shape — PieceShape
     * @param {Float32Array} pieces — PIECE_FLOATS por pieza
     */
    draw(shape, pieces) {
        const gl = this._gl;
        gl.bindVertexArray(this._arrays.get(shape));
        gl.bindBuffer(gl.ARRAY_BUFFER, this._pieceBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, pieces, gl.STREAM_DRAW);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, shape.length / floatsOf(SHAPE_LAYOUT), pieces.length / PIECE_FLOATS);
    }
}
