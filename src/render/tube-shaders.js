/** tube-shaders.js — Sombreado del tubo: luz difusa y brillo, con la zona señalada más clara. */

/** Componentes con color propio; las siguientes repiten. */
export const MAX_COLORS = 6;

export const VERTEX_SHADER = `#version 300 es
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aCurve;   // avance 0..1, componente
uniform mat4 uViewProjection;
out vec3 vPosition;
out vec3 vNormal;
out float vAdvance;
flat out int vComponent;
void main() {
    vPosition = aPosition;
    vNormal = aNormal;
    vAdvance = aCurve.x;
    vComponent = int(aCurve.y);
    gl_Position = uViewProjection * vec4(aPosition, 1.0);
}`;

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec3 vPosition;
in vec3 vNormal;
in float vAdvance;
flat in int vComponent;
uniform vec3 uEye;
uniform vec3 uLight;          // hacia la luz, unitario
uniform vec3 uBackground;
uniform vec3 uColors[${MAX_COLORS}];
uniform bool uAlong;          // color según el avance en lugar de por componente
uniform vec4 uHighlight;      // centro y radio; radio 0 = nada señalado
uniform vec2 uDepthRange;     // distancia al ojo donde empieza y termina el velo
out vec4 outColor;

vec3 alongColor(float t) {
    return 0.55 + 0.38 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.62)));
}

void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(uEye - vPosition);
    vec3 base = uAlong ? alongColor(vAdvance) : uColors[vComponent % ${MAX_COLORS}];
    // Difusa envolvente: el lado en sombra conserva forma y color
    float diffuse = 0.5 + 0.5 * dot(n, uLight);
    float specular = pow(max(dot(n, normalize(uLight + v)), 0.0), 48.0);
    vec3 color = base * mix(0.32, 1.08, diffuse * diffuse) + 0.28 * specular;
    // Borde oscuro: separa las hebras en los cruces
    color *= mix(0.55, 1.0, smoothstep(0.0, 0.45, dot(n, v)));
    if (uHighlight.w > 0.0) {
        float near = 1.0 - smoothstep(0.4 * uHighlight.w, uHighlight.w, distance(vPosition, uHighlight.xyz));
        color = mix(color, vec3(1.0), 0.45 * near);
    }
    float veil = smoothstep(uDepthRange.x, uDepthRange.y, distance(uEye, vPosition));
    outColor = vec4(mix(color, uBackground, 0.45 * veil), 1.0);
}`;
