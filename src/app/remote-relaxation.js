/**
 * RemoteRelaxation — La relajación que corre en otro hilo (relaxation-worker.js), vista desde la página.
 *
 * Mientras nadie toque la cuerda ni cambie una opción, el nudo se relaja allá, a su velocidad, y acá solo se dibuja.
 * Ante cualquier cambio sigue la página, como si el otro hilo no existiera, y al rato de estar tranquila vuelve allá.
 *
 * - Lo que llega es el estado completo, y no solo las posiciones: la página puede seguir desde ahí cuando quiera, sin
 *   pedir nada. Lo que el otro hilo haya avanzado de más se descarta.
 * - Los dos recorren el mismo camino. Al pasar para allá, la página sigue simulando hasta que el otro la alcanza, y
 *   recién ahí lo adopta: así no hay ni una pausa ni un salto.
 * - Después de mandar un estado, el otro hilo espera a que se lo pidan de nuevo. Así no se juntan mensajes, y si la
 *   página queda oculta se duerme.
 */

/** Cuadros de 1/60 s sin ningún cambio para pasar al otro hilo: mientras se mueve un control, no conviene. */
const QUIET_FRAMES = 12;
/** Si en estos no la alcanzó, la página lo espera quieta: simular en los dos lados sería peor. */
const PATIENCE_FRAMES = 90;

/** @typedef {{progress: ReturnType<import('./knot-modes.js').Relaxation['progress']>, busy: number}} RemoteProgress */

export class RemoteRelaxation {
    /** @param {() => Worker} [create] */
    constructor(create = () => new Worker(new URL('./relaxation-worker.js', import.meta.url), {type: 'module'})) {
        this._create = create;
        /** @type {Worker|null} */
        this._worker = null;
        this._isReady = false;
        /** Se puede usar. En false, todo pasa en la página: el navegador no lo permite, o una prueba no lo quiere. */
        this.isEnabled = true;
        this._id = 0;
        /** Hay una simulación en marcha. */
        this._isRunning = false;
        /** Ya alcanzó a la página, y es la que se ve. */
        this.isAdopted = false;
        /** Lo último que llegó y todavía no se usó. @type {RemoteProgress|null} */
        this._arrived = null;
        /** De qué relajación es, y sin qué cambios. */
        this._relaxation = null;
        this._revision = 0;
        this._stepsPerFrame = 0;
        /** Cuadros que pasaron desde el último cambio, y desde que empezó. */
        this._quiet = 0;
        this._waited = 0;
        /** Milisegundos que lleva simulando. */
        this.busy = 0;
    }

    /** Prepara el hilo, para que ya esté cuando haga falta. */
    load() {
        if (this._worker || !this.isEnabled) return;
        try {
            this._worker = this._create();
        } catch {
            this.isEnabled = false;
            return;
        }
        this._worker.onmessage = ({data}) => {
            if (data.isReady) this._isReady = true;
            else if (data.id === this._id) this._arrived = data;
        };
        // Un navegador viejo, o falta un archivo
        this._worker.onerror = () => {
            this.stop();
            this._worker.terminate();
            this.isEnabled = false;
        };
    }

    /**
     * Se llama en cada cuadro en que el nudo se relaja solo.
     * @param {import('./knot-session.js').KnotSession} session
     * @param {number} stepsPerFrame — cada 1/60 s
     * @param {number} frames — cuántos de esos vale este cuadro
     * @returns {boolean} si ya se encargó: la página no tiene que simular
     */
    advance(session, stepsPerFrame, frames) {
        if (!this.isEnabled) return false;
        const {relaxation} = session, {revision} = relaxation;
        if (relaxation !== this._relaxation || revision !== this._revision || stepsPerFrame !== this._stepsPerFrame) {
            this.stop();
            Object.assign(this, {_relaxation: relaxation, _revision: revision, _stepsPerFrame: stepsPerFrame});
        }
        this._quiet += frames;
        if (this._quiet < QUIET_FRAMES) return false;
        this.load();
        if (!this._isReady) return false;
        if (!this._isRunning) {
            this._isRunning = true;
            this._send({state: session.save(), rope: session.setup.rope, stepsPerFrame});
            return false;
        }
        this._waited += frames;
        this._receive(session);
        if (this.isAdopted) session.elapsed += frames;
        return this.isAdopted || this._waited > PATIENCE_FRAMES;
    }

    /** Usa lo que haya llegado, y pide más. @param {import('./knot-session.js').KnotSession} session */
    _receive(session) {
        if (!this._arrived) return;
        const {progress, busy} = this._arrived;
        this._arrived = null;
        this.busy = busy;
        this.isAdopted ||= progress.steps >= session.steps;
        if (this.isAdopted) session.relaxation.follow(progress);
        this._worker.postMessage({id: this._id});
    }

    /** Desde ahora simula la página, con el último estado que llegó. */
    stop() {
        this._quiet = 0;
        if (!this._isRunning) return;
        this._isRunning = false;
        this._send(null);
    }

    /** @param {import('./steady-relaxation.js').SteadyStart|null} start — null: nada que simular */
    _send(start) {
        this._id++;
        this._arrived = null;
        this.isAdopted = false;
        this._waited = 0;
        this.busy = 0;
        this._worker.postMessage({id: this._id, start});
    }
}
