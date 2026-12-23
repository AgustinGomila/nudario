/** rope-shaders.js — Sombreado de las cuerdas abiertas: el color dice cuánta tensión hay en cada parte. */

import {SHADE} from './tube-shaders.js';

export const ROPE_VERTEX_SHADER = `#version 300 es
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aRope;   // tensión 0..1, hacia la línea pintada −1..1, si es del poste
uniform mat4 uViewProjection;
out vec3 vPosition;
out vec3 vNormal;
out vec3 vRope;
void main() {
    vPosition = aPosition;
    vNormal = aNormal;
    vRope = aRope;
    gl_Position = uViewProjection * vec4(aPosition, 1.0);
}`;

export const ROPE_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec3 vPosition;
in vec3 vNormal;
in vec3 vRope;
uniform vec3 uEye;
uniform vec3 uLight;          // hacia la luz, unitario
uniform vec3 uTensions[3];    // floja, a medias y tirante
uniform vec3 uStripe;
uniform vec3 uPost;
uniform bool uStriped;        // con la línea pintada
out vec4 outColor;
${SHADE}

vec3 ropeColor() {
    float t = 2.0 * vRope.x;
    vec3 color = t < 1.0 ? mix(uTensions[0], uTensions[1], t) : mix(uTensions[1], uTensions[2], t - 1.0);
    if (!uStriped) return color;
    float soft = fwidth(vRope.y);
    return mix(color, uStripe, smoothstep(0.96 - soft, 0.96 + soft, vRope.y));
}

void main() {
    vec3 base = vRope.z > 0.5 ? uPost : ropeColor();
    outColor = vec4(shade(base, normalize(vNormal), normalize(uEye - vPosition), uLight), 1.0);
}`;
