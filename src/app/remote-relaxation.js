/**
 * RemoteRelaxation — La relajación que corre en otro hilo (relaxation-worker.js), vista desde la página.
 *
 * Se le manda el estado con que empieza, y ella sola va a su velocidad. Devuelve posiciones en un array que va y viene:
 * mientras lo tiene la página, el otro hilo sigue simulando pero no manda nada. Así nunca se juntan mensajes.
 */

/** @typedef {{id: number, positions: Float64Array, steps: number, busy: number}} RemotePositions */

export class RemoteRelaxation {
    constructor() {
        this._worker = new Worker(new URL('./relaxation-worker.js', import.meta.url), {type: 'module'});
        this._id = 0;
        /** Hay una simulación en marcha. */
        this.isRunning = false;
        /** Lo último que llegó y todavía no se usó. @type {RemotePositions|null} */
        this._arrived = null;
        /** Milisegundos que lleva simulando. */
        this.busy = 0;
        this._worker.onmessage = ({data}) => {
            if (data.id === this._id) this._arrived = data;
        };
    }

    /** @param {ConstructorParameters<typeof import('./steady-relaxation.js').SteadyRelaxation>[0]} start */
    start(start) {
        this._send(start);
    }

    /** Se queda quieta, lista para otra. */
    stop() {
        if (this.isRunning) this._send(null);
    }

    /** @param {Object|null} start — null: nada que simular */
    _send(start) {
        this._id++;
        this._arrived = null;
        this.isRunning = start !== null;
        this.busy = 0;
        this._worker.postMessage({id: this._id, start});
    }

    /** Le pasa a la sesión lo último que llegó. @param {import('./knot-session.js').KnotSession} session */
    update(session) {
        if (!this._arrived) return;
        const {id, positions, steps, busy} = this._arrived;
        this._arrived = null;
        this.busy = busy;
        session.follow(positions, steps);
        this._worker.postMessage({id, positions}, [positions.buffer]);
    }

    /** Termina el hilo. */
    close() {
        this._worker.terminate();
    }
}
