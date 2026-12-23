/** gl-program.js — Compila un programa WebGL2, ubica sus uniforms y describe sus atributos. */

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
 * Describe un buffer de floats con los atributos uno detrás de otro, en las ubicaciones 0, 1, 2…
 * Trabaja sobre el vertex array y el buffer enlazados.
 * @param {WebGL2RenderingContext} gl
 * @param {readonly number[]} sizes — floats de cada atributo
 * @param {boolean} [instanced] — avanza por instancia y no por vértice
 */
export function describeAttributes(gl, sizes, instanced = false) {
    const stride = floatsOf(sizes) * Float32Array.BYTES_PER_ELEMENT;
    let offset = 0;
    sizes.forEach((size, location) => {
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset);
        if (instanced) gl.vertexAttribDivisor(location, 1);
        offset += size * Float32Array.BYTES_PER_ELEMENT;
    });
}

/**
 * Floats que ocupa cada vértice.
 * @param {readonly number[]} sizes — floats de cada atributo
 */
export const floatsOf = (sizes) => sizes.reduce((sum, size) => sum + size, 0);
