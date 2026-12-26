/**
 * RoomRenderer — Dibuja las paredes de una ProjectionRoom y sus diagramas.
 *
 * Va antes que el nudo y sin profundidad: las paredes siempre están detrás de todo.
 */

import {axisVector, planeAxes} from '../core/geometry/vectors.js';
import {ARROW_WIDTH, arrowStrokes, signStrokes} from './diagram-marks.js';
import {diagramStrokes, STROKE_FLOATS, STROKE_LAYOUT, strokePoints} from './diagram-strokes.js';
import {createProgram, describeAttributes} from './gl-program.js';
import {
    STROKE_FRAGMENT_SHADER,
    STROKE_VERTEX_SHADER,
    WALL_FRAGMENT_SHADER,
    WALL_VERTEX_SHADER,
} from './room-shaders.js';
import {setStrandColor} from './strand-color.js';

/** Claridad de cada pared (x, y, z): distintas para que se lea la esquina. */
const SHADES = Object.freeze([0.965, 0.93, 1]);

/** Disco de un signo, en medias habitaciones: del mismo tamaño en pantalla para cualquier nudo. */
const DISC_RADIUS = 0.046;
/** Tinta sobre la pared, más apagada que la cuerda. Las flechas van sin apagar, para que contrasten. */
const WASH = 0.28;
/** Trazo de + y −, en radios del disco. */
const GLYPH_WIDTH = 0.17;
/** Paredes y trazos son rectángulos, que arma el shader. */
const QUAD_CORNERS = 4;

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
        describeAttributes(gl, STROKE_LAYOUT, true);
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
            const color = wallColor(style, wall.axis);
            this._useOnWall(this._wall, room, wall, viewProjection, color, style);
            gl.uniform3fv(this._wall.uniforms.uGrid, faded(style.grid, style));
            gl.bindVertexArray(this._emptyArray);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, QUAD_CORNERS);
        }
        // El piso solo no tiene diagrama
        const points = room.walls.some(({diagram}) => diagram.arcs.length > 0) ? strokePoints(knot) : null;
        for (const wall of room.walls) {
            if (wall.fade === 0 || !points) continue;
            const color = wallColor(style, wall.axis);
            this._useOnWall(this._stroke, room, wall, viewProjection, color, style);
            setStrandColor(gl, this._stroke.uniforms, diagramColors(style, wall));
            const {axis, diagram: {arcs}, coloring, numbers, signs} = wall, {lineRadius} = room;
            const turns = numbers?.values.map((value) => value / numbers.modulus);
            this._drawStrokes(diagramStrokes(knot, points, arcs, axis, coloring, turns), lineRadius);
            if (!signs) continue;
            setStrandColor(gl, this._stroke.uniforms, {colors: [style.arrow], colorAlong: false});
            this._drawStrokes(arrowStrokes(knot, arcs, axis, lineRadius), ARROW_WIDTH * lineRadius, 0);
            const radius = DISC_RADIUS * room.halfSize;
            const {discs, glyphs} = signStrokes(knot, signs.crossings, axis, lineRadius, radius);
            setStrandColor(gl, this._stroke.uniforms, {colors: [...style.signColors, color], colorAlong: false});
            this._drawStrokes(discs, radius);
            this._drawStrokes(glyphs, GLYPH_WIDTH * radius);
        }
        gl.disable(gl.BLEND);
    }

    /** @param {Float32Array|number[]} strokes @param {number} radius — medio ancho @param {number} [wash] */
    _drawStrokes(strokes, radius, wash = WASH) {
        const gl = this._gl;
        gl.uniform1f(this._stroke.uniforms.uWash, wash);
        gl.uniform1f(this._stroke.uniforms.uRadius, radius);
        gl.bindVertexArray(this._strokeArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, this._strokeBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strokes), gl.STREAM_DRAW);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, QUAD_CORNERS, strokes.length / STROKE_FLOATS);
    }

    /**
     * Prepara un programa para dibujar sobre una pared.
     * @param {ReturnType<typeof createProgram>} shader
     * @param {import('./projection-room.js').ProjectionRoom} room
     * @param {import('./projection-room.js').ProjectionRoom['walls'][number]} wall
     * @param {Float32Array} viewProjection
     * @param {number[]} color — RGB 0..1 de la pared
     * @param {import('./knot-renderer.js').KnotStyle} style
     */
    _useOnWall({program, uniforms}, room, {axis, side, fade}, viewProjection, color, style) {
        const gl = this._gl;
        const [u, v] = planeAxes(axis);
        const frame = Float32Array.from([axisVector(u), axisVector(v), axisVector(axis, side)].flat());
        gl.useProgram(program);
        gl.uniformMatrix4fv(uniforms.uViewProjection, false, viewProjection);
        gl.uniformMatrix3fv(uniforms.uFrame, false, frame);
        gl.uniform1f(uniforms.uHalfSize, room.halfSize);
        gl.uniform3fv(uniforms.uWall, color);
        gl.uniform3fv(uniforms.uBackground, style.background);
        gl.uniform1f(uniforms.uFade, fade);
    }
}

/**
 * Un color de las paredes, mezclado con el fondo según lo opacas que sean: detrás no hay otra cosa.
 * @param {number[]} color — RGB 0..1
 * @param {import('./knot-renderer.js').KnotStyle} style
 */
function faded(color, {background, wallOpacity}) {
    return color.map((v, i) => background[i] + wallOpacity * (v - background[i]));
}

/**
 * El color con que se ve una pared.
 * @param {import('./knot-renderer.js').KnotStyle} style
 * @param {number} axis — 0, 1 o 2
 */
function wallColor(style, axis) {
    return faded(style.wall.map((v) => v * SHADES[axis]), style);
}

/**
 * Los colores de los trazos de un diagrama. Los de los números y los tres del coloreo mandan sobre el color único: ahí
 * el color es el dato.
 * @param {import('./knot-renderer.js').KnotStyle} style
 * @param {import('./projection-room.js').ProjectionRoom['walls'][number]} wall
 * @returns {{colors: number[][], colorAlong: boolean}}
 */
function diagramColors(style, {coloring, numbers}) {
    // Con la rueda de colores: ver `turns` en diagramStrokes()
    if (numbers) return {colors: style.arcColors, colorAlong: true};
    if (coloring) return {colors: style.arcColors, colorAlong: false};
    return style.diagram ? {colors: [style.diagram], colorAlong: false} : style;
}
