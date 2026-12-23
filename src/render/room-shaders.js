/** room-shaders.js — Paredes y trazos de los diagramas. */

import {STRAND_COLOR} from './strand-color.js';

/** Esquinas de un cuadrado −1..1 como franja de dos triángulos. */
const CORNER = 'vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;';

/** uFrame lleva (u, v, hacia adentro) de la pared al espacio. */
const PLACE = `
uniform mat4 uViewProjection;
uniform mat3 uFrame;
uniform float uHalfSize;
vec4 onWall(vec2 p) { return uViewProjection * vec4(uFrame * vec3(p, -uHalfSize), 1.0); }`;

/** Celdas por lado de la pared, y ancho de sus líneas en píxeles. */
const GRID_CELLS = 8, GRID_LINE = 0.8;

export const WALL_VERTEX_SHADER = `#version 300 es
${PLACE}
out vec2 vPlace;
void main() {
    ${CORNER}
    vPlace = corner;
    gl_Position = onWall(corner * uHalfSize);
}`;

export const WALL_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 vPlace;               // −1..1 sobre la pared
uniform vec3 uWall;
uniform vec3 uGrid;
uniform vec3 uBackground;
uniform float uFade;
out vec4 outColor;
void main() {
    vec2 cell = (vPlace * 0.5 + 0.5) * ${GRID_CELLS.toFixed(1)};
    vec2 off = abs(cell - round(cell)) / fwidth(cell);
    // La parte del píxel que ocupa la línea
    float line = clamp(0.5 + ${(GRID_LINE / 2).toFixed(2)} - min(off.x, off.y), 0.0, 1.0);
    outColor = vec4(mix(uBackground, mix(uWall, uGrid, line), uFade), 1.0);
}`;

export const STROKE_VERTEX_SHADER = `#version 300 es
layout(location = 0) in vec4 aEnds;    // (u, v) de cada punta
layout(location = 1) in vec2 aCurve;   // avance 0..1, componente
${PLACE}
uniform float uRadius;
out vec2 vPoint;
flat out vec4 vEnds;
flat out vec2 vCurve;
void main() {
    ${CORNER}
    vec2 along = aEnds.zw - aEnds.xy;
    float size = length(along);
    along = size > 1e-6 ? along / size : vec2(1.0, 0.0);
    // Un poco más que el trazo: lugar para suavizar el borde
    float reach = uRadius * 1.5;
    vec2 middle = 0.5 * (aEnds.xy + aEnds.zw);
    vPoint = middle + along * corner.x * (0.5 * size + reach) + vec2(-along.y, along.x) * corner.y * reach;
    vEnds = aEnds;
    vCurve = aCurve;
    gl_Position = onWall(vPoint);
}`;

/** Segmento de puntas redondas: los contiguos se unen sin huecos en cualquier ángulo. */
export const STROKE_FRAGMENT_SHADER = `#version 300 es
precision highp float;
precision highp int;
in vec2 vPoint;
flat in vec4 vEnds;
flat in vec2 vCurve;
uniform vec3 uWall;
uniform vec3 uBackground;
uniform float uRadius;
uniform float uWash;          // cuánto se mezcla con la pared
uniform float uFade;
out vec4 outColor;
${STRAND_COLOR}
void main() {
    vec2 along = vEnds.zw - vEnds.xy, from = vPoint - vEnds.xy;
    float t = clamp(dot(from, along) / max(dot(along, along), 1e-12), 0.0, 1.0);
    float d = length(from - t * along);
    float soft = fwidth(d);
    float alpha = 1.0 - smoothstep(uRadius - soft, uRadius + soft, d);
    if (alpha <= 0.0) discard;
    vec3 ink = mix(strandColor(vCurve.x, int(vCurve.y)), uWall, uWash);
    outColor = vec4(mix(uBackground, ink, uFade), alpha);
}`;
