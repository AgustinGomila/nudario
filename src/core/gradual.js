/** gradual.js — Cuentas largas, repartidas entre cuadros: generadores que frenan cada tanto y devuelven un valor. */

/**
 * La hace entera.
 * @template T
 * @param {Generator<*, T>} work
 * @returns {T}
 */
export function finish(work) {
    for (; ;) {
        const {done, value} = work.next();
        if (done) return value;
    }
}

/**
 * Sigue hasta terminar o hasta que `now()` pase `deadline`; al menos hasta la próxima vez que frena.
 * @template T
 * @param {Generator<*, T>} work
 * @param {number} deadline
 * @param {() => number} [now]
 * @returns {T|null} null si todavía falta
 */
export function advance(work, deadline, now = () => performance.now()) {
    for (; ;) {
        const {done, value} = work.next();
        if (done) return value;
        if (now() >= deadline) return null;
    }
}
