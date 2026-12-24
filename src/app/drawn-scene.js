/**
 * DrawnScene — Recuerda lo último que se dibujó, para no repetirlo si nada cambió: con el nudo quieto gastaría batería.
 *
 * Compara los datos del dibujo en lugar de esperar avisos: así nadie tiene que acordarse de avisar.
 */

export class DrawnScene {
    constructor() {
        this.forget();
    }

    /** El próximo cuadro se dibuja aunque sea igual. */
    forget() {
        this._knot = null;
        this._positions = null;
        this._state = null;
    }

    /**
     * Si hay que dibujar. En ese caso, lo recuerda.
     * @param {import('../core/knots/knot.js').Knot} knot
     * @param {Object} state — lo demás de lo que depende el dibujo; nada que después cambie en el lugar
     */
    changes(knot, state) {
        const {positions} = knot;
        if (knot === this._knot && positions.every((v, i) => v === this._positions[i]) && isSame(state, this._state)) {
            return false;
        }
        if (knot !== this._knot) this._positions = positions.slice();
        else this._positions.set(positions);
        this._knot = knot;
        this._state = state;
        return true;
    }
}

/**
 * Si dos datos valen lo mismo, también por dentro.
 * @param {*} a
 * @param {*} b
 * @returns {boolean}
 */
function isSame(a, b) {
    if (Object.is(a, b)) return true;
    if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((key) => key in b && isSame(a[key], b[key]));
}
