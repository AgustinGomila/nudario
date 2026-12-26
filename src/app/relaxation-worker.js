/** relaxation-worker.js — La relajación en otro hilo. Del otro lado está RemoteRelaxation, que explica los mensajes. */

import {SteadyRelaxation} from './steady-relaxation.js';

/** Con todo al día, cada cuánto se fija si ya toca otro paso, en milisegundos. */
const REST_MS = 3;
/** Si la página no pide nada en este tiempo, está tapada o quieta: se duerme hasta que vuelva a pedir. */
const LEASE_MS = 250;

/** @type {SteadyRelaxation|null} */
let relaxation = null;
let id = 0;
/** La página ya usó lo último que se le mandó. */
let isAwaited = false;
let heardAt = 0, sentStep = -1;
/** Ya hay un turno pedido. */
let isDue = false;
// Un temporizador de cero se demora: un mensaje propio vuelve enseguida, y deja pasar a los que estaban esperando
const {port1: own, port2: next} = new MessageChannel();
own.onmessage = () => turn();

/** Pide otro turno. @param {boolean} soon — hay pasos atrasados */
function askTurn(soon) {
    if (isDue) return;
    isDue = true;
    if (soon) next.postMessage(null);
    else setTimeout(turn, REST_MS);
}

/** Un turno de la simulación. */
function turn() {
    isDue = false;
    if (!relaxation || performance.now() - heardAt > LEASE_MS) return;
    const isLate = relaxation.advance(), {steps, isActive, busy} = relaxation;
    if (isAwaited && (steps !== sentStep || !isActive)) {
        isAwaited = false;
        sentStep = steps;
        self.postMessage({id, progress: relaxation.progress(), busy});
        // Se acomodó, y la página ya lo sabe
        if (!isActive) return;
    }
    askTurn(isLate);
}

self.onmessage = ({data}) => {
    if (data.start !== undefined) {
        ({id} = data);
        relaxation = data.start && new SteadyRelaxation(data.start);
        sentStep = -1;
    } else if (data.id !== id) return;
    heardAt = performance.now();
    isAwaited = true;
    if (relaxation) askTurn(true);
};

self.postMessage({isReady: true});
