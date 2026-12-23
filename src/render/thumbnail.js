/**
 * thumbnail.js — Diagrama 2D de un nudo, visto desde el eje z, con los cruces cortados.
 */

/** Cuánto se pasa el borrado de cada punta, en lados: si no, entre dos vecinos queda un resto. */
const OVERLAP = 0.15;
/** Medidas relativas al lado del lienzo. */
const LINE = 0.065, GAP = 0.055, MARGIN = 0.1;
/** @enum {string} — modos del lienzo */
const Composite = Object.freeze({ERASE: 'destination-out', PAINT: 'source-over'});
/** Para borrar importa que sea opaco, no cuál. */
const OPAQUE = '#000';

/**
 * @param {HTMLCanvasElement} canvas — cuadrado
 * @param {import('../core/knots/knot.js').Knot} knot
 * @param {string[]} colors — CSS, uno por componente
 * @param {number} [line] — grosor, respecto del lado del lienzo
 */
export function drawThumbnail(canvas, knot, colors, line = LINE) {
    const ctx = canvas.getContext('2d'), size = canvas.width;
    const {positions: p, vertexCount, next, previous, componentOf} = knot;
    let extent = 0;
    for (let i = 0; i < vertexCount; i++) extent = Math.max(extent, Math.abs(p[3 * i]), Math.abs(p[3 * i + 1]));
    const scale = size * (0.5 - MARGIN) / extent;
    const x = (i) => size / 2 + scale * p[3 * i], y = (i) => size / 2 - scale * p[3 * i + 1];
    const height = (i) => p[3 * i + 2] + p[3 * next[i] + 2];
    const order = Array.from({length: vertexCount}, (_, i) => i).sort((a, b) => height(a) - height(b));

    ctx.clearRect(0, 0, size, size);
    for (const i of order) {
        // De abajo hacia arriba: cada lado borra un margen a sus costados y después se pinta
        ctx.globalCompositeOperation = Composite.ERASE;
        ctx.lineCap = 'butt';
        stroke(ctx, size * (line + GAP * line / LINE), OPAQUE, extended([x(i), y(i)], [x(next[i]), y(next[i])]));
        ctx.globalCompositeOperation = Composite.PAINT;
        ctx.lineCap = 'round';
        // Con sus vecinos, para tapar lo que el margen les borró
        const run = [previous[i], i, next[i], next[next[i]]];
        stroke(ctx, size * line, colors[componentOf[i] % colors.length], run.map((k) => [x(k), y(k)]));
    }
}

/**
 * Un lado, un poco más largo en las dos puntas.
 * @param {number[]} from — xy
 * @param {number[]} to — xy
 */
function extended(from, to) {
    const [dx, dy] = [0, 1].map((c) => OVERLAP * (to[c] - from[c]));
    return [[from[0] - dx, from[1] - dy], [to[0] + dx, to[1] + dy]];
}

/**
 * Una línea quebrada.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {string} color — CSS
 * @param {number[][]} points — xy de cada punto
 */
function stroke(ctx, width, color, points) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.beginPath();
    points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.stroke();
}
