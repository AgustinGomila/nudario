/** FrameTimes — En qué se va el tiempo de un cuadro. Cada parte termina al anotarla: entre todas suman el total. */

/**
 * SIMULATION: relajar. WALLS: armar los diagramas. DRAWING: preparar la malla y mandarla a dibujar. GPU: esperar a que
 * la placa de video termine, que solo se mide a pedido. REST: lo demás.
 * @enum {string}
 */
export const FramePart = Object.freeze({
    SIMULATION: 'simulation', WALLS: 'walls', DRAWING: 'drawing', GPU: 'gpu', REST: 'rest',
});

export class FrameTimes {
    /** @param {() => number} [now] — milisegundos */
    constructor(now = () => performance.now()) {
        this._now = now;
        this.start();
    }

    /** Empieza un cuadro. */
    start() {
        /** Milisegundos, por FramePart. @type {Record<string, number>} */
        this.parts = Object.fromEntries(Object.values(FramePart).map((part) => [part, 0]));
        this._last = this._now();
    }

    /** Lo que pasó desde la última vez fue de esta parte. @param {string} part — FramePart */
    mark(part) {
        const now = this._now();
        this.parts[part] += now - this._last;
        this._last = now;
    }
}
