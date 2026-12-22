/**
 * RoomRenderer — Dibuja las paredes de una ProjectionRoom y sus diagramas.
 *
 * Va antes que el nudo y sin profundidad: las paredes siempre están detrás de todo.
 */

import {diagramStrokes, STROKE_FLOATS} from './diagram-strokes.js';
import {createProgram} from './gl-program.js';
import {
    STROKE_FRAGMENT_SHADER, STROKE_VERTEX_SHADER, WALL_FRAGMENT_SHADER, WALL_VERTEX_SHADER,
} from './room-shaders.js';
import {setStrandColor} from './strand-color.js';

/** Claridad de cada pared (x, y, z): distintas para que se lea la esquina. */
const SHADES = Object.freeze([0.965, 0.93, 1]);

export class RoomRenderer {
    /** @param {WebGL2RenderingContext} gl */
    constructor(gl) {
        this._gl = gl;
        this._wall = createProgram(gl, WALL_VERTEX_SHADER, WALL_FRAGMENT_SHADER);
        this._stroke = createProgram(gl, STROKE_VERTEX_SHADER, STROKE_FRAGMENT_SHADER);
        this._emptyArray = gl.createVertexArray();
        this._strokeArray = gl.createVertexArray();
        this._strokeBuffer = gl.createBuffer();
        gl.bindVertexArray(this._strokeArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, this._strokeBuffer);
        [[0, 4, 0], [1, 2, 4]].forEach(([location, size, offset]) => {
            gl.enableVertexAttribArray(location);
            gl.vertexAttribPointer(location, size, gl.FLOAT, false, 4 * STROKE_FLOATS, 4 * offset);
            gl.vertexAttribDivisor(location, 1);
        });
    }

    /**
     * @param {import('./projection-room.js').ProjectionRoom} room
     * @param {import('../core/knots/knot.js').Knot} knot
     * @param {Float32Array} viewProjection
     * @param {import('./knot-renderer.js').KnotStyle} style
     */
    render(room, knot, viewProjection, style) {
        const gl = this._gl;
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        for (const wall of room.walls) {
            if (wall.fade === 0) continue;
            const color = style.wall.map((v) => v * SHADES[wall.axis]);
            this._useOnWall(this._wall, room, wall, viewProjection, color, style);
            gl.uniform3fv(this._wall.uniforms.uGrid, style.grid);
            gl.bindVertexArray(this._emptyArray);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        for (const wall of room.walls) {
            if (wall.fade === 0) continue;
            const color = style.wall.map((v) => v * SHADES[wall.axis]);
            this._useOnWall(this._stroke, room, wall, viewProjection, color, style);
            gl.uniform1f(this._stroke.uniforms.uRadius, room.lineRadius);
            setStrandColor(gl, this._stroke.uniforms, wall.coloring ? {colors: style.arcColors, colorAlong: false} : style);
            const strokes = diagramStrokes(knot, wall.diagram.arcs, wall.axis, wall.coloring);
            gl.bindVertexArray(this._strokeArray);
            gl.bindBuffer(gl.ARRAY_BUFFER, this._strokeBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, strokes, gl.STREAM_DRAW);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, strokes.length / STROKE_FLOATS);
        }
        gl.disable(gl.BLEND);
    }

    _useOnWall({program, uniforms}, room, {axis, side, fade}, viewProjection, color, style) {
        const gl = this._gl;
        const frame = new Float32Array(9);
        frame[(axis + 1) % 3] = 1;
        frame[3 + (axis + 2) % 3] = 1;
        frame[6 + axis] = side;
        gl.useProgram(program);
        gl.uniformMatrix4fv(uniforms.uViewProjection, false, viewProjection);
        gl.uniformMatrix3fv(uniforms.uFrame, false, frame);
        gl.uniform1f(uniforms.uHalfSize, room.halfSize);
        gl.uniform3fv(uniforms.uWall, color);
        gl.uniform3fv(uniforms.uBackground, style.background);
        gl.uniform1f(uniforms.uFade, fade);
    }
}
