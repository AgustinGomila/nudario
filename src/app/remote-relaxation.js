/**
 * RemoteRelaxation — La relajación que corre en otro hilo (relaxation-worker.js), vista desde la página.
 *
 * El nudo se relaja allá, a su velocidad, y acá solo se dibuja. Si cambia una opción sigue la página, como si el otro
 * hilo no existiera, y al rato de estar tranquila vuelve allá. Tirar de la cuerda y fijar puntos no lo interrumpe.
 *
 * - Al pasar, la página manda el estado, deja de simular y espera la respuesta: uno o dos cuadros.
 * - Lo que llega es el estado completo, y no solo las posiciones: la página puede seguir desde ahí cuando quiera, sin
 *   pedir nada. Lo que el otro hilo haya avanzado de más se descarta.
 * - Un mensaje de ida, uno de vuelta: cada pedido lleva lo que quiere la mano, si cambió, y la respuesta ya lo tiene
 *   aplicado. Así no se juntan mensajes y siempre se sabe con qué se simuló. Con la página oculta, aquel se duerme.
 */

/** Cuadros de 1/60 s sin ningún cambio para pasar al otro hilo: mientras se mueve un control, no conviene. */
const QUIET_FRAMES = 12;
/** Si en estos no contesta, algo anda mal: no se lo usa más. */
const PATIENCE_FRAMES = 120;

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
        /** Ya contestó: es la que se ve. */
        this.isAdopted = false;
        /** Lo último que llegó y todavía no se usó. @type {RemoteProgress|null} */
        this._arrived = null;
        /** De qué relajación es, y sin qué cambios. @type {import('./knot-modes.js').Relaxation|null} */
        this._relaxation = null;
        this._revision = 0;
        this._stepsPerFrame = 0;
        /** Lo último de la mano que se mandó, y cuántas veces se había tocado la cuerda. */
        this._hand = null;
        this._touches = 0;
        /** Cuadros que pasaron desde el último cambio, y desde que contestó. */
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
        this._worker.onerror = () => this._giveUp();
    }

    /** De ahora en más, todo en la página. */
    _giveUp() {
        this.stop();
        this._worker.terminate();
        this.isEnabled = false;
    }

    /**
     * Se llama en cada cuadro en que la cuerda se mueve.
     * @param {import('./knot-session.js').KnotSession} session
     * @param {number} stepsPerFrame — cada 1/60 s
     * @param {number} frames — cuántos de esos vale este cuadro
     * @returns {boolean} si se encarga: la página no tiene que simular
     */
    advance(session, stepsPerFrame, frames) {
        if (!this.isEnabled) return false;
        const {relaxation} = session, {revision} = relaxation;
        if (relaxation !== this._relaxation || revision !== this._revision || stepsPerFrame !== this._stepsPerFrame) {
            this.stop();
            this._quiet = 0;
            Object.assign(this, {_relaxation: relaxation, _revision: revision, _stepsPerFrame: stepsPerFrame});
        }
        this._quiet += frames;
        if (this._quiet < QUIET_FRAMES) return false;
        this.load();
        if (!this._isReady) return false;
        if (this._isRunning) this._receive();
        else {
            this._isRunning = true;
            this._keepHand();
            this._send({state: session.save(), rope: session.setup.rope, running: session.relaxing, stepsPerFrame});
        }
        this._waited += frames;
        if (this._waited > PATIENCE_FRAMES) {
            this._giveUp();
            return false;
        }
        session.elapsed += frames;
        return true;
    }

    /** Anota lo que quiere la mano, que se está por mandar. */
    _keepHand() {
        this._hand = this._relaxation.hand;
        this._touches = this._relaxation.touches;
    }

    /** Usa lo que haya llegado, y pide más. */
    _receive() {
        if (!this._arrived) return;
        const {progress, busy} = this._arrived, isLast = this._touches === this._relaxation.touches;
        this._arrived = null;
        this._waited = 0;
        this.busy = busy;
        this.isAdopted = true;
        this._relaxation.follow(progress, this._hand, isLast);
        if (!isLast) this._keepHand();
        this._worker.postMessage({id: this._id, hand: isLast ? null : this._hand});
    }

    /** Desde ahora simula la página, con el último estado que llegó. */
    stop() {
        if (!this._isRunning) return;
        this._isRunning = false;
        this._relaxation.land();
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
