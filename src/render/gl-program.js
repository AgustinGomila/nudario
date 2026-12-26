/** gl-program.js — Prepara WebGL2: tamaño del lienzo, luz, programas con sus uniforms, y atributos. */

import {floatsOf} from './vertex-layout.js';

const MAX_PIXEL_RATIO = 2;
const LIGHT = Object.freeze([-0.35, 0.75, 0.56]);   // relativa a la cámara: derecha, arriba, atrás

/** Píxeles por punto de la página, con toda la resolución. */
export const pixelRatio = () => Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);

/**
 * Ajusta el lienzo a su tamaño en pantalla.
 * @param {HTMLCanvasElement} canvas
 * @param {number} [resolution] — parte de los píxeles de la pantalla, a lo ancho y a lo alto
 * @returns {number} proporción ancho / alto
 */
export function fitCanvas(canvas, resolution = 1) {
    const ratio = pixelRatio() * resolution;
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
    }
    return width / height;
}

/**
 * Hacia dónde está la luz, que acompaña a la cámara.
 * @param {import('./camera.js').Camera} camera
 */
export function lightOf({basis: {right, up, back}}) {
    return [0, 1, 2].map((c) => LIGHT[0] * right[c] + LIGHT[1] * up[c] + LIGHT[2] * back[c]);
}

/**
 * @param {WebGL2RenderingContext} gl
 * @param {string} vertexSource
 * @param {string} fragmentSource
 * @returns {{program: WebGLProgram, uniforms: Object<string, WebGLUniformLocation>}} los uniforms
 *   de tipo array van sin el "[0]"
 */
export function createProgram(gl, vertexSource, fragmentSource) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
            throw new Error(`Shader: ${gl.getShaderInfoLog(shader)}`);
        }
        gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
        throw new Error(`Programa: ${gl.getProgramInfoLog(program)}`);
    }
    const uniforms = {};
    const total = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) ?? 0;
    for (let i = 0; i < total; i++) {
        const name = gl.getActiveUniform(program, i).name.replace('[0]', '');
        uniforms[name] = gl.getUniformLocation(program, name);
    }
    return {program, uniforms};
}

/**
 * Describe un buffer de floats con los atributos uno detrás de otro, en ubicaciones seguidas.
 * Trabaja sobre el vertex array y el buffer enlazados.
 * @param {WebGL2RenderingContext} gl
 * @param {readonly number[]} sizes — floats de cada atributo
 * @param {boolean} [instanced] — avanza por instancia y no por vértice
 * @param {number} [first] — ubicación del primero
 */
export function describeAttributes(gl, sizes, instanced = false, first = 0) {
    const stride = floatsOf(sizes) * Float32Array.BYTES_PER_ELEMENT;
    let offset = 0;
    sizes.forEach((size, k) => {
        const location = first + k;
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset);
        if (instanced) gl.vertexAttribDivisor(location, 1);
        offset += size * Float32Array.BYTES_PER_ELEMENT;
    });
}
