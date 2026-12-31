/**
 * Wave — Ondas que viajan por la cuerda, enroscadas alrededor de su eje, como un tirabuzón que avanza.
 *
 * Cada una es un grupo de unas pocas crestas, la más alta en el medio. En un lugar fijo de la cuerda, lo que se ve es
 * una vuelta alrededor del eje en cada período. Es una fuerza más: no puede romper el nudo.
 *
 * Para enroscarse hace falta saber, en cada vértice, hacia dónde es «al costado», y que no pegue saltos de uno al
 * siguiente. Se elige una dirección en el primero y se la lleva por la cuerda, girándola lo menos posible. Al dar toda
 * la vuelta no llega igual que salió: esa diferencia se reparte entre todos los vértices.
 */

import {cross, dot, unit} from '../geometry/vectors.js';

/** Ancho del grupo, en largos de onda: se llegan a ver unas tres crestas. */
const WIDTH = 0.6;
const TURN = 2 * Math.PI;
/** Cuánto tira la cuerda a lo largo, por la repulsión: medido con el trébol acomodado. */
const TENSION = 0.02;
/** Pendiente de la cuerda enroscada: con más no alcanza el largo, que no se estira. 1 son 45°. */
const STEEPEST = 1;
/**
 * Lo más rápido que la onda lleva a un vértice alrededor del eje, en lados por paso. Con más, el movimiento llega a su
 * tope (ver Relaxer) y, en lugar de una onda, la cuerda se arruga.
 */
const FASTEST = 0.2;

/**
 * @typedef {Object} WaveShape
 * @property {number} amplitude — altura de la cresta, en lados; 0: no hay onda
 * @property {number} length — de una cresta a la siguiente, en lados
 * @property {number} period — pasos que tarda en dar una vuelta alrededor del eje
 * @property {number} pulses — cuántas hay en cada cuerda, a la misma distancia una de la otra
 * @property {number|null} [only] — la única cuerda por la que van: las demás se mueven si ella las empuja; null: van
 *   por todas
 */

export class Wave {
    /** @param {import('../knots/knot.js').Knot} knot */
    constructor(knot) {
        this.knot = knot;
        /** Lo que avanzaron las ondas, en lados. */
        this._travelled = 0;
        /** Por cuerda: la dirección al costado del primer vértice, y lo que falta girar al dar la vuelta. */
        this._sides = knot.components.map(() => ({side: [1, 0, 0], twist: 0}));
        this._normals = new Float64Array(3 * knot.vertexCount);
    }

    /** Lo que hace falta para seguir desde acá en otro momento: ver Relaxer.save(). */
    save() {
        return {travelled: this._travelled, sides: this._sides.map(({side, twist}) => ({side: [...side], twist}))};
    }

    /** @param {ReturnType<Wave['save']>} saved */
    restore({travelled, sides}) {
        this._travelled = travelled;
        this._sides = sides.map(({side, twist}) => ({side: [...side], twist}));
    }

    /**
     * Suma la fuerza de un paso.
     * @param {Float64Array} force — xyz por vértice
     * @param {WaveShape} shape
     * @param {Object} rope
     * @param {number} rope.inertia — ver Relaxer
     * @param {number} rope.stiffness — ídem, la fuerza de la flexión
     */
    push(force, {amplitude, length, period, pulses, only = null}, {inertia, stiffness}) {
        const turn = TURN / period, {components, positions: p, next, previous} = this.knot, n = this._normals;
        this._travelled += length / period;
        // Para que el vértice gire a esa distancia del eje hay que vencer lo que se frena en cada paso y, a un cuarto
        // de vuelta de eso, la cuerda que quiere enderezarse
        const brake = turn * Math.hypot(1 - inertia * Math.cos(turn), inertia * Math.sin(turn)), bend = TURN / length;
        const straighten = stiffness * (2 - 2 * Math.cos(bend)) ** 2 + TENSION * bend ** 2;
        const push = Math.min(amplitude, STEEPEST * length / TURN, FASTEST / turn) * Math.hypot(brake, straighten);
        components.forEach(({start, count}, c) => {
            if (only !== null && c !== only) return;
            const {twist} = this._carry(c), spacing = count / pulses, width = WIDTH * length;
            for (let i = start; i < start + count; i++) {
                const step = i - start;
                // Hasta la onda más cercana, con signo
                const away = step - this._travelled, u = away - spacing * Math.round(away / spacing);
                const size = push * Math.exp(-((u / width) ** 2) / 2);
                const angle = TURN * u / length - twist * step / count;
                const a = 3 * i, b = 3 * next[i], z = 3 * previous[i];
                const along = unit([p[b] - p[z], p[b + 1] - p[z + 1], p[b + 2] - p[z + 2]]);
                const side = [n[a], n[a + 1], n[a + 2]], other = cross(along, side);
                const cos = size * Math.cos(angle), sin = size * Math.sin(angle);
                for (let k = 0; k < 3; k++) force[a + k] += cos * side[k] + sin * other[k];
            }
        });
    }

    /**
     * Lleva la dirección al costado por toda una cuerda, desde donde estaba en el paso anterior.
     * @param {number} component
     */
    _carry(component) {
        const {components: {[component]: {start, count}}, positions: p, next, previous} = this.knot;
        const own = this._sides[component];
        let side = own.side, first = null;
        const alongAt = (i) => {
            const b = 3 * next[i], z = 3 * previous[i];
            return unit([p[b] - p[z], p[b + 1] - p[z + 1], p[b + 2] - p[z + 2]]);
        };
        for (let i = start; i < start + count; i++) {
            side = across(side, alongAt(i));
            first ??= side;
            this._normals.set(side, 3 * i);
        }
        const along = alongAt(start), back = across(side, along);
        const twist = Math.atan2(dot(cross(first, back), along), dot(first, back));
        // El mismo giro se puede contar con una vuelta de más: se sigue con la cuenta más parecida a la de antes
        own.twist = twist + TURN * Math.round((own.twist - twist) / TURN);
        own.side = first;
        return own;
    }
}

/**
 * La parte de `side` perpendicular a la cuerda, de largo 1.
 * @param {number[]} side
 * @param {number[]} along — unitario
 */
function across(side, along) {
    const share = dot(side, along), rest = side.map((v, k) => v - share * along[k]);
    if (Math.hypot(...rest) > 1e-6) return unit(rest);
    // Justo a lo largo: sirve cualquier otra
    return across([along[1], along[2], along[0]], along);
}
