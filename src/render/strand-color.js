/** strand-color.js — El color de la cuerda, igual en el tubo y en las paredes. */

/** Componentes con color propio; las siguientes repiten. Alcanza para T(8, 8), el del catálogo que tiene más. */
export const MAX_COLORS = 8;

/** GLSL: vec3 strandColor(avance 0..1, componente). */
export const STRAND_COLOR = `
uniform vec3 uColors[${MAX_COLORS}];
uniform bool uAlong;          // color según el avance en lugar de por componente
vec3 strandColor(float advance, int component) {
    if (uAlong) return 0.55 + 0.38 * cos(6.28318 * (advance + vec3(0.0, 0.33, 0.62)));
    return uColors[component % ${MAX_COLORS}];
}`;

/**
 * @param {WebGL2RenderingContext} gl
 * @param {Object<string, WebGLUniformLocation>} uniforms — los de un programa que use STRAND_COLOR
 * @param {{colors: number[][], colorAlong: boolean}} style
 */
export function setStrandColor(gl, uniforms, {colors, colorAlong}) {
    gl.uniform3fv(uniforms.uColors, Array.from({length: MAX_COLORS}, (_, i) => colors[i % colors.length]).flat());
    gl.uniform1i(uniforms.uAlong, colorAlong ? 1 : 0);
}
