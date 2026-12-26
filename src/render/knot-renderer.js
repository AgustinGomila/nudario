/**
 * KnotRenderer — Dibuja la escena en WebGL2: el nudo como tubo, cinta o cuentas y varillas y, si hay, las paredes.
 *
 * No conoce la simulación ni la interfaz: recibe el nudo, la cámara y un estilo por cuadro.
 */

import {createProgram, describeAttributes, fitCanvas, lightOf, pixelRatio} from './gl-program.js';
import {
    arrowPieces,
    beadPieces,
    farthestPieces,
    PIECE_FLOATS,
    PieceShape,
    pinPieces,
    stickPieces
} from './knot-pieces.js';
import {beadMarblePieces, innerMarblePieces, marblePieces, paintedTrail} from './marble.js';
import {PAINT_FORWARD, paintedArrows} from './paint.js';
import {PieceRenderer} from './piece-renderer.js';
import {RibbonMesh} from './ribbon-mesh.js';
import {RoomRenderer} from './room-renderer.js';
import {setStrandColor} from './strand-color.js';
import {SurfaceRenderer} from './surface-renderer.js';
import {INNER_ROUND, TubeMesh, VERTEX_FLOATS, VERTEX_LAYOUT} from './tube-mesh.js';
import {FRAGMENT_SHADER, VERTEX_SHADER} from './tube-shaders.js';

/** Cuántas cuentas, las más cercanas, se dibujan más redondas al mirarlas de cerca. */
const CLOSE_BEADS = 24;
/** Centro y radio de lo señalado. */
const NO_HIGHLIGHT = Object.freeze([0, 0, 0, 0]);

/**
 * @typedef {Object} KnotStyle
 * @property {number} radius — del tubo, en lados
 * @property {number} opacity — 0..1, de la cuerda; las varillas van siempre opacas
 * @property {boolean} colorAlong — color a lo largo de la curva en lugar de por componente
 * @property {number[][]} colors — RGB 0..1 por componente
 * @property {number[][]} arcColors — ídem, los tres del coloreo de los diagramas
 * @property {boolean} beads — cuentas y varillas en lugar del tubo
 * @property {import('./ribbon-mesh.js').Ribbon|null} ribbon — una cinta en lugar del tubo
 * @property {number|null} travelled — lo que avanzó la canica, en lados; null si no hay
 * @property {{component: number, first: boolean}|null} inside — se mira desde adentro de esa cuerda; `first`: desde la
 *   canica misma, que entonces no se dibuja. Null: desde afuera
 * @property {boolean} closeUp — se mira desde la cuerda misma
 * @property {number[]} marble — RGB 0..1 de la canica y de su estela
 * @property {boolean} trail — la canica deja una estela en la cinta
 * @property {boolean} orientation — flechas en el sentido en que se recorre la cuerda
 * @property {number[]} paintedArrow — RGB 0..1 de las pintadas en una cuerda de un solo color; si no, van con `arrow`
 * @property {number} arrowSize — largo de cada una, en lados
 * @property {Iterable<number>} pins — vértices fijos: se marcan con una bolita
 * @property {number[]} arrow — RGB 0..1 de las flechas, sobre la cuerda y sobre los diagramas, y de los puntos fijos
 * @property {number[][]} signColors — ídem, cruce positivo y negativo
 * @property {number[]} background — RGB 0..1
 * @property {number[]} wall — RGB 0..1 de las paredes
 * @property {number[]} grid — ídem, de su cuadrícula
 * @property {number} wallOpacity — 0..1, de las paredes y su cuadrícula, pero no de los diagramas
 * @property {number[]|null} diagram — RGB 0..1 de todos los trazos de los diagramas; null: los de la cuerda
 * @property {number[][]} seifertColors — ídem, uno por cara de la superficie
 * @property {number} seifertOpacity — 0..1
 * @property {{point: number[], radius: number}|null} highlight
 * @property {{values: Float64Array, colors: number[][]}|null} scale — para colorear según un valor de cada vértice,
 *   −1..1; los colores, RGB 0..1, en −1, 0 y 1. null: no se usa
 */

export class KnotRenderer {
    /** @param {HTMLCanvasElement} canvas */
    constructor(canvas) {
        this.canvas = canvas;
        const gl = canvas.getContext('webgl2', {antialias: true, alpha: false});
        if (!gl) throw new Error('WebGL2 no disponible');
        this._gl = gl;
        this._knot = null;
        this._mesh = null;
        /** La malla ya tiene las posiciones de este cuadro. */
        this._isReady = false;
        /** Parte de los píxeles de la pantalla que se usan, a lo ancho y a lo alto. */
        this.resolution = 1;
        /** Cuántas veces se perdió lo dibujado, con todo lo que había en la placa de video. */
        this.losses = 0;
        this._createResources();
        canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
        canvas.addEventListener('webglcontextrestored', () => {
            this.losses++;
            this._createResources();
            if (this._knot) this.setKnot(this._knot);
        });
    }

    /** @param {import('../core/knots/knot.js').Knot} knot */
    setKnot(knot) {
        this._knot = knot;
        // La malla se arma al dibujar: depende de si es un tubo o una cinta
        this._mesh = null;
        this._isReady = false;
    }

    /** Lo que se tuerce cada cuerda de la cinta sin contar los medios giros, en radianes; null si no hay cinta. */
    get ribbonTwists() {
        return this._mesh instanceof RibbonMesh ? this._mesh.twists : null;
    }

    /**
     * La malla para dibujar, nueva si cambió la forma de la cuerda.
     * @param {KnotStyle} style
     */
    _meshFor({ribbon, inside}) {
        const plane = ribbon?.plane ?? null, isFine = this._mesh?.section === INNER_ROUND;
        if (!this._mesh || (this._mesh.plane ?? null) !== plane || isFine !== Boolean(inside)) {
            this._mesh = ribbon ? new RibbonMesh(this._knot, plane)
                : new TubeMesh(this._knot, inside ? INNER_ROUND : undefined);
            this._allocate();
        }
        if (ribbon) {
            this._mesh.setHalfTurns(ribbon.halfTurns);
            this._mesh.passing = ribbon.passing ?? false;
        }
        return this._mesh;
    }

    /** Reserva lugar para la malla en la placa de video. */
    _allocate() {
        const gl = this._gl;
        gl.bindVertexArray(this._vertexArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, this._vertexBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, this._mesh.vertices.byteLength, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this._indexBuffer);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this._mesh.indices, gl.STATIC_DRAW);
    }

    /**
     * Pone al día la malla antes de dibujar, para quien ubica la cámara sobre ella. Después hay que llamar a render().
     * @param {KnotStyle} style
     */
    prepare(style) {
        this._updateMesh(style);
        this._isReady = true;
        return this._mesh;
    }

    /** La placa de video, según el navegador, y con cuántas muestras por píxel dibuja. */
    get hardware() {
        const gl = this._gl, names = gl.getExtension('WEBGL_debug_renderer_info');
        return {
            gpu: String(gl.getParameter(names?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)),
            samples: gl.getParameter(gl.SAMPLES),
        };
    }

    /** Espera a que la placa termine de dibujar. Solo para medirla: frena todo. */
    finish() {
        const gl = this._gl;
        // finish() no espera en todos los navegadores; leer un píxel sí
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    }

    /** La menor resolución con que se ve bien: con menos de un píxel por punto, una cuerda fina se corta. */
    get leastResolution() {
        return Math.min(1, 1 / pixelRatio());
    }

    /** Ajusta el lienzo a su tamaño en pantalla. @returns {number} proporción ancho / alto */
    resize() {
        return fitCanvas(this.canvas, this.resolution);
    }

    /**
     * @param {import('./camera.js').Camera} camera
     * @param {KnotStyle} style
     * @param {import('./projection-room.js').ProjectionRoom|null} [room]
     * @param {{surface: import('../core/topology/seifert-surface.js').SeifertSurface, frame: Float64Array}|null}
     *   [seifert] — la superficie y los ejes en que está
     */
    render(camera, style, room = null, seifert = null) {
        const gl = this._gl;
        if (!this._knot || gl.isContextLost()) return;

        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.clearColor(...style.background, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const viewProjection = camera.viewProjection;
        if (room) this._roomRenderer.render(room, this._knot, viewProjection, style);
        gl.enable(gl.DEPTH_TEST);
        // Las cuentas no la usan, pero la canica va por ella
        if (!style.beads || style.travelled !== null) this._updateMesh(style);
        const isClear = style.opacity < 1 || style.inside !== null;
        // Lo que se ve a través de la cuerda va antes; lo que queda delante, de nuevo después
        if (isClear) this._drawExtras(camera, style);
        if (style.beads) this._drawBeads(camera, style);
        else if (isClear) this._drawClearMesh(camera, style);
        else this._drawMesh(camera, style);
        this._drawExtras(camera, style);
        if (seifert) {
            this._surfaceRenderer.render(seifert.surface, {
                frame: seifert.frame, viewProjection, eye: camera.eye, light: lightOf(camera),
                opacity: style.seifertOpacity, colors: style.seifertColors,
            });
        }
        if (style.inside) this._drawInnerWall(camera, style);
    }

    /**
     * El tubo o la cinta.
     * @param {import('./camera.js').Camera} camera
     * @param {KnotStyle} style
     */
    _drawMesh(camera, style) {
        const gl = this._gl;
        this._use(this._tube, camera, style);
        gl.bindVertexArray(this._vertexArray);
        gl.drawElements(gl.TRIANGLES, this._mesh.indices.length, gl.UNSIGNED_INT, 0);
    }

    /**
     * Ídem, translúcidos.
     * @param {import('./camera.js').Camera} camera
     * @param {KnotStyle} style
     */
    _drawClearMesh(camera, style) {
        const gl = this._gl, mesh = this._mesh;
        this._use(this._tube, camera, style);
        gl.uniform1f(this._tube.uniforms.uOpacity, style.opacity);
        gl.bindVertexArray(this._vertexArray);
        gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, mesh.farthestFirst(camera.eye));
        this._blend(() => gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_INT, 0));
    }

    /**
     * Pinta algo translúcido, ya ordenado, sobre lo que tiene detrás. Solo las caras que miran al ojo: las de atrás lo
     * harían más opaco de lo elegido.
     * @param {() => void} draw
     */
    _blend(draw) {
        const gl = this._gl;
        gl.enable(gl.CULL_FACE);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        draw();
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        // Su profundidad, para lo que se dibuja después: las flechas y la superficie de Seifert
        gl.colorMask(false, false, false, false);
        draw();
        gl.colorMask(true, true, true, true);
        gl.disable(gl.CULL_FACE);
    }

    /**
     * Lo que va sobre la cuerda o adentro: la canica, las flechas y los puntos fijos.
     * @param {import('./camera.js').Camera} camera
     * @param {KnotStyle} style
     */
    _drawExtras(camera, style) {
        if (style.travelled !== null) this._drawMarble(camera, style);
        if (style.orientation) this._drawArrows(camera, style);
        const pins = pinPieces(this._knot, style.radius, style.pins);
        if (pins.length) this._drawMarks(camera, style, PieceShape.BEAD, pins);
    }

    /**
     * La pared de la cuerda en la que se está, sobre todo lo que se ve a través de ella. Hacia cualquier lado se sale
     * por una sola cara: la primera de las que miran hacia adentro. Con los tramos cercanos antes, las demás no pasan
     * la prueba de profundidad.
     * @param {import('./camera.js').Camera} camera
     * @param {KnotStyle} style
     */
    _drawInnerWall(camera, style) {
        const gl = this._gl, {uniforms} = this._tube, {inside, opacity} = style;
        const indices = this._mesh.nearestFirst(inside.component, camera.eye);
        this._use(this._tube, camera, style);
        gl.uniform1f(uniforms.uOpacity, opacity);
        gl.uniform1i(uniforms.uInside, 1);
        gl.bindVertexArray(this._vertexArray);
        gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, indices);
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.FRONT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_INT, 0);
        gl.disable(gl.BLEND);
        gl.cullFace(gl.BACK);
        gl.disable(gl.CULL_FACE);
        gl.uniform1i(uniforms.uInside, 0);
        // Quedó a medias: con la cuerda opaca, el próximo dibujo no los vuelve a cargar
        gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, this._mesh.indices);
    }

    /**
     * La malla con las posiciones actuales, ya en la placa de video. Si la dejó prepare(), no la rehace.
     * @param {KnotStyle} style
     */
    _updateMesh(style) {
        if (this._isReady) {
            this._isReady = false;
            return;
        }
        const gl = this._gl, {ribbon, radius, scale} = style, mesh = this._meshFor(style);
        mesh.update(ribbon ? ribbon.width / 2 : radius, scale?.values);
        gl.bindBuffer(gl.ARRAY_BUFFER, this._vertexBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.vertices);
    }

    /** @param {import('./camera.js').Camera} camera @param {KnotStyle} style */
    _drawArrows(camera, style) {
        const {beads, radius, arrowSize, colorAlong, scale, arrow, paintedArrow} = style;
        if (beads) this._drawMarks(camera, style, PieceShape.ARROW, arrowPieces(this._knot, radius, arrowSize));
        else {
            const color = colorAlong || scale ? arrow : paintedArrow;
            this._drawPaint(camera, style, paintedArrows(this._mesh, arrowSize, camera.eye), color);
        }
    }

    /**
     * Las varillas van opacas: son el hilo que se ve a través de las cuentas.
     * @param {import('./camera.js').Camera} camera
     * @param {KnotStyle} style
     */
    _drawBeads(camera, style) {
        const {radius, scale, opacity, closeUp} = style, values = scale?.values ?? null, pieces = this._pieceRenderer;
        const beads = farthestPieces(beadPieces(this._knot, radius, values), camera.eye);
        const far = Math.max(0, beads.length - (closeUp ? CLOSE_BEADS * PIECE_FLOATS : 0));
        const draw = () => {
            pieces.draw(PieceShape.BEAD, beads.subarray(0, far));
            if (closeUp) pieces.draw(PieceShape.MARBLE, beads.subarray(far));
        };
        this._use(pieces.shader, camera, style);
        pieces.draw(PieceShape.STICK, stickPieces(this._knot, radius, values));
        if (opacity === 1) {
            draw();
            return;
        }
        this._gl.uniform1f(pieces.shader.uniforms.uOpacity, opacity);
        this._blend(draw);
    }

    /** @param {import('./camera.js').Camera} camera @param {KnotStyle} style */
    _drawMarble(camera, style) {
        const {ribbon, beads, radius, travelled, trail, marble, inside} = style, mesh = this._mesh;
        if (ribbon && trail) {
            this._drawPaint(camera, style, paintedTrail(mesh, ribbon.width, travelled), marble);
        }
        const pieces = ribbon ? marblePieces(mesh, ribbon.width, travelled)
            : beads ? beadMarblePieces(mesh, radius, travelled)
                : innerMarblePieces(mesh, radius, travelled, inside?.first ? inside.component : null);
        this._drawMarks(camera, style, PieceShape.MARBLE, pieces, marble);
    }

    /**
     * Lo pintado sobre la cuerda.
     * @param {import('./camera.js').Camera} camera
     * @param {KnotStyle} style
     * @param {Float32Array} vertices — de paint.js
     * @param {number[]} color — RGB 0..1
     */
    _drawPaint(camera, style, vertices, color) {
        const gl = this._gl, {uniforms} = this._tube, {ribbon, radius} = style;
        this._use(this._tube, camera, {...style, colors: [color], colorAlong: false, scale: null});
        gl.uniform1i(uniforms.uPainted, 1);
        gl.uniform1f(uniforms.uForward, PAINT_FORWARD * (ribbon ? ribbon.width / 2 : radius));
        gl.bindVertexArray(this._paintArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, this._paintBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STREAM_DRAW);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.drawArrays(gl.TRIANGLES, 0, vertices.length / VERTEX_FLOATS);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.uniform1i(uniforms.uPainted, 0);
        gl.uniform1f(uniforms.uForward, 0);
    }

    /**
     * Flechas de las cuentas, puntos fijos o la canica.
     * @param {import('./camera.js').Camera} camera
     * @param {KnotStyle} style
     * @param {Float32Array} shape — PieceShape
     * @param {Float32Array} marks — una pieza por marca
     * @param {number[]} [color] — RGB 0..1
     */
    _drawMarks(camera, style, shape, marks, color = style.arrow) {
        const pieces = this._pieceRenderer;
        this._use(pieces.shader, camera, {...style, colors: [color], colorAlong: false, scale: null});
        pieces.draw(shape, marks);
    }

    /**
     * Pone en uso un programa con el sombreado del tubo.
     * @param {ReturnType<typeof createProgram>} shader
     * @param {import('./camera.js').Camera} camera
     * @param {KnotStyle} style
     */
    _use({program, uniforms: u}, camera, style) {
        const gl = this._gl;
        gl.useProgram(program);
        gl.uniformMatrix4fv(u.uViewProjection, false, camera.viewProjection);
        gl.uniform3fv(u.uEye, camera.eye);
        gl.uniform3fv(u.uLight, lightOf(camera));
        gl.uniform3fv(u.uBackground, style.background);
        gl.uniform1f(u.uOpacity, 1);
        setStrandColor(gl, u, style);
        const {highlight, scale} = style;
        gl.uniform1i(u.uByScale, scale ? 1 : 0);
        if (scale) gl.uniform3fv(u.uScaleColors, scale.colors.flat());
        gl.uniform4fv(u.uHighlight, highlight ? [...highlight.point, highlight.radius] : NO_HIGHLIGHT);
        gl.uniform2f(u.uDepthRange, ...camera.veil(this._knot.radius()));
    }

    _createResources() {
        const gl = this._gl;
        this._tube = createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
        this._roomRenderer = new RoomRenderer(gl);
        this._surfaceRenderer = new SurfaceRenderer(gl);
        this._pieceRenderer = new PieceRenderer(gl);
        this._vertexArray = gl.createVertexArray();
        this._vertexBuffer = gl.createBuffer();
        this._indexBuffer = gl.createBuffer();
        gl.bindVertexArray(this._vertexArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, this._vertexBuffer);
        describeAttributes(gl, VERTEX_LAYOUT);
        this._paintArray = gl.createVertexArray();
        this._paintBuffer = gl.createBuffer();
        gl.bindVertexArray(this._paintArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, this._paintBuffer);
        describeAttributes(gl, VERTEX_LAYOUT);
    }
}
