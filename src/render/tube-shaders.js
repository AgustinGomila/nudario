/**
 * tube-shaders.js — Sombreado del tubo: luz difusa y brillo, con la zona señalada más clara. El color, por cuerda o por
 * una escala: la altura en w, o la curvatura.
 */

import {STRAND_COLOR} from './strand-color.js';

/** GLSL: vec3 shade(color, normal, hacia el ojo, hacia la luz), todos unitarios. */
export const SHADE = `
vec3 shade(vec3 base, vec3 n, vec3 v, vec3 light) {
    // Difusa envolvente: el lado en sombra conserva forma y color
    float diffuse = 0.5 + 0.5 * dot(n, light);
    float specular = pow(max(dot(n, normalize(light + v)), 0.0), 48.0);
    vec3 color = base * mix(0.32, 1.08, diffuse * diffuse) + 0.28 * specular;
    // Borde oscuro: separa las hebras en los cruces
    return color * mix(0.55, 1.0, smoothstep(0.0, 0.45, dot(n, v)));
}`;

export const VERTEX_SHADER = `#version 300 es
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aCurve;   // avance 0..1, componente, valor −1..1 para la escala de color
uniform mat4 uViewProjection;
uniform vec3 uEye;
uniform float uForward;     // lo pintado se compara como si estuviera más cerca del ojo, en lados: ver paint.js
out vec3 vPosition;
out vec3 vNormal;
out float vAdvance;
out float vValue;
flat out int vComponent;
void main() {
    vPosition = aPosition;
    vNormal = aNormal;
    vAdvance = aCurve.x;
    vValue = aCurve.z;
    vComponent = int(aCurve.y);
    gl_Position = uViewProjection * vec4(aPosition, 1.0);
    if (uForward > 0.0) {
        vec4 closer = uViewProjection * vec4(aPosition + uForward * normalize(uEye - aPosition), 1.0);
        gl_Position.z = closer.z / closer.w * gl_Position.w;
    }
}`;

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;
precision highp int;
in vec3 vPosition;
in vec3 vNormal;
in float vAdvance;
in float vValue;
flat in int vComponent;
uniform vec3 uEye;
uniform vec3 uLight;          // hacia la luz, unitario
uniform vec3 uBackground;
uniform vec4 uHighlight;      // centro y radio; radio 0 = nada señalado
uniform vec2 uDepthRange;     // distancia al ojo donde empieza y termina el velo
uniform bool uByScale;        // color según el valor
uniform vec3 uScaleColors[3];   // en −1, 0 y 1
uniform bool uInside;         // se la mira desde adentro
uniform float uOpacity;       // 0..1
uniform bool uPainted;        // el valor es la opacidad: ver paint.js
out vec4 outColor;

${STRAND_COLOR}
${SHADE}

vec3 scaleColor(float value) {
    return mix(uScaleColors[1], value < 0.0 ? uScaleColors[0] : uScaleColors[2], abs(value));
}

void main() {
    vec3 n = normalize(uInside ? -vNormal : vNormal);
    vec3 v = normalize(uEye - vPosition);
    vec3 base = uByScale ? scaleColor(vValue) : strandColor(vAdvance, vComponent);
    vec3 color = shade(base, n, v, uLight);
    if (uHighlight.w > 0.0) {
        float near = 1.0 - smoothstep(0.4 * uHighlight.w, uHighlight.w, distance(vPosition, uHighlight.xyz));
        color = mix(color, vec3(1.0), 0.45 * near);
    }
    float veil = smoothstep(uDepthRange.x, uDepthRange.y, distance(uEye, vPosition));
    // De canto se atraviesa más material: así se distingue el contorno aunque sea casi transparente
    float edge = 1.0 - abs(dot(n, v)), opacity = mix(uOpacity, 1.0, 0.5 * edge * edge);
    outColor = vec4(mix(color, uBackground, 0.45 * veil), uPainted ? smoothstep(0.0, 1.0, vValue) : opacity);
}`;
