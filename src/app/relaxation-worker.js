/**
 * relaxation-worker.js — La relajación en otro hilo. Del otro lado está RemoteRelaxation, que explica los mensajes.
 *
 * Es un prototipo: por ahora lo usa solo la prueba de rendimiento, para saber cuánto se ganaría.
 */

import {SteadyRelaxation} from './steady-relaxation.js';

/** Con todo al día, cada cuánto se fija si ya toca otro paso, en milisegundos. */
const REST_MS = 3;

/** @type {SteadyRelaxation|null} */
let relaxation = null;
let id = 0;
/** Donde se copian las posiciones para mandarlas; null: lo tiene el otro hilo. @type {Float64Array|null} */
let copy = null;
let sentStep = -1;
// Un temporizador de cero se demora: un mensaje propio vuelve enseguida, y deja pasar a los que estaban esperando
const {port1: own, port2: next} = new MessageChannel();
own.onmessage = () => turn();

/** Un turno de la simulación. */
function turn() {
    if (!relaxation) return;
    const isLate = relaxation.advance();
    if (copy && relaxation.steps !== sentStep) {
        const {steps, busy} = relaxation, positions = copy;
        positions.set(relaxation.positions);
        copy = null;
        sentStep = steps;
        self.postMessage({id, positions, steps, busy}, [positions.buffer]);
    }
    if (isLate) next.postMessage(null);
    else setTimeout(turn, REST_MS);
}

self.onmessage = ({data}) => {
    if (data.positions) {
        // De una simulación anterior ya no sirven
        if (data.id === id) copy = data.positions;
        return;
    }
    const isIdle = !relaxation;
    ({id} = data);
    relaxation = data.start && new SteadyRelaxation(data.start);
    copy = relaxation && new Float64Array(relaxation.positions.length);
    sentStep = -1;
    // Si ya estaba andando, el turno que está pedido sigue con esta
    if (relaxation && isIdle) turn();
};
