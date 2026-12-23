/** MoveHistory — Movimientos de Reidemeister vistos: cuántos de cada tipo, y los recientes para mostrarlos. */

/** Cuánto queda a la vista cada uno. */
const VISIBLE_MS = 1600;
/** Al relajar un nudo enredado hay muchos a la vez: se muestran los últimos. */
const MAX_VISIBLE = 12;

export class MoveHistory {
    constructor() {
        this.clear();
    }

    clear() {
        /** Por tipo: 1, 2, 3. */
        this.counts = {1: 0, 2: 0, 3: 0};
        this._recent = [];
    }

    /**
     * @param {number} axis — de la pared donde pasaron
     * @param {import('../core/topology/reidemeister.js').Move[]} moves
     * @param {number} time — ms
     */
    add(axis, moves, time) {
        for (const move of moves) {
            if (move.type === null) continue;   // sin identificar: no se inventa un tipo
            this.counts[move.type]++;
            this._recent.push({...move, axis, time});
        }
    }

    /**
     * @param {number} time — milisegundos, del cuadro
     * @returns {(import('../core/topology/reidemeister.js').Move & {axis: number, age: number})[]} `age`: 0..1
     */
    recent(time) {
        this._recent = this._recent.filter((move) => time - move.time < VISIBLE_MS).slice(-MAX_VISIBLE);
        return this._recent.map((move) => ({...move, age: (time - move.time) / VISIBLE_MS}));
    }
}
