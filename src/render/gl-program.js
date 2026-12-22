/** gl-program.js — Compila un programa WebGL2 y ubica sus uniforms. */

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
