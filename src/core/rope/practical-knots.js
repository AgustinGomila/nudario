/**
 * practical-knots.js — Los nudos que se atan en una cuerda de verdad: su forma inicial, floja, y de dónde se tira.
 *
 * El poste está sobre el eje z.
 */

import {DEGREE} from '../geometry/rotation.js';
import {cross, unit} from '../geometry/vectors.js';
import {ROPE_RADIUS} from './contacts.js';

/** @enum {string} */
export const PracticalKnot = Object.freeze({
    REEF: 'reef', GRANNY: 'granny', THIEF: 'thief', GRIEF: 'grief', SHEET: 'sheet', FISHERMAN: 'fisherman',
    ZEPPELIN: 'zeppelin', BUTTERFLY: 'butterfly', CARRICK: 'carrick', CLOVE: 'clove', COW: 'cow',
    CONSTRICTOR: 'constrictor', TURNS: 'turns', HALF_HITCHES: 'half-hitches', NOOSE: 'noose', BOWLINE: 'bowline',
    EIGHT_LOOP: 'eight-loop', OVERHAND: 'overhand', EIGHT: 'eight', PRUSIK: 'prusik', KLEMHEIST: 'klemheist',
    TAUT_LINE: 'taut-line',
});

const D = 2 * ROPE_RADIUS;
export const POST_RADIUS = 4;
/** Desde el medio hasta cada extremo del poste, o de la cuerda en que se ata el Prusik. */
export const POST_HALF_HEIGHT = 26;
/** Radio al que va el centro de la cuerda, con algo de lugar. */
const AROUND_POST = POST_RADIUS + ROPE_RADIUS + 0.1;
/** Largo de la parte cargada y de la cola. */
const FIRM = 14, TAIL = 14, BEND_FIRM = 22;
/** Puntos por tramo al suavizar la curva, y largo de los pedazos en que se parte una recta. */
const SAMPLES = 40, STRAIGHT_PIECE = 3;
const TURN = 2 * Math.PI;
/** La cuerda en que se ata el Prusik, y las vueltas para cada lado. */
const PRUSIK_ROPE = 1.7, PRUSIK_WRAPS = 2;
/** @enum {number} — el lugar de cada traba del Prusik en `bars` */
export const PrusikBar = Object.freeze({TOP: 0, BOTTOM: 1});
/**
 * Atravesadas, una en cada extremo: el Prusik no las puede pasar. La de arriba va casi de frente a la vista con que se
 * abre; la de abajo, de costado a las dos puntas, que bajan sin tocarla.
 */
const PRUSIK_BARS = Object.freeze([[1, 35], [-1, 172]].map(([side, angle]) => Object.freeze({
    radius: PRUSIK_ROPE, height: side * (POST_HALF_HEIGHT - PRUSIK_ROPE), half: 9,
    way: Object.freeze([Math.cos(angle * DEGREE), Math.sin(angle * DEGREE), 0]),
})));

/**
 * Un nudo listo para probar.
 * @typedef {Object} PracticalSetup
 * @property {number[][][]} strands — los vértices de cada cuerda, a distancia 1
 * @property {(number[]|null)[]} loads — por punta, hacia dónde tira la carga; null si no lleva
 * @property {(number[]|null)[]} tails — ídem, hacia dónde tira la mano que sostiene la cola
 * @property {number} [anchor] — la punta que está fija a algo y devuelve la fuerza de las demás, si no se compensan
 * @property {boolean} [tightened] — si se lo aprieta de las dos puntas: la mano tira de la cola tanto como la carga
 * @property {number} post — radio del poste; 0: no hay
 * @property {readonly import('./contacts.js').Crossbar[]} [bars] — las trabas que lo atraviesan, si lleva
 * @property {{from: number, to: number}} [hitch] — del tensor: los vértices que rodean la cuerda firme, donde empuja la
 *   mano
 * @property {boolean} twists — si hace falta la torsión: ver docs/architecture.md
 */

/** Por PracticalKnot. @type {Readonly<Record<string, () => PracticalSetup>>} */
const BUILDERS = Object.freeze({
    [PracticalKnot.REEF]: () => bend(false),
    [PracticalKnot.GRANNY]: () => bend(true),
    [PracticalKnot.THIEF]: () => thief(false),
    [PracticalKnot.GRIEF]: () => thief(true),
    [PracticalKnot.SHEET]: sheetBend,
    [PracticalKnot.FISHERMAN]: doubleFisherman,
    [PracticalKnot.ZEPPELIN]: zeppelin,
    [PracticalKnot.BUTTERFLY]: butterfly,
    [PracticalKnot.CARRICK]: carrick,
    [PracticalKnot.CLOVE]: cloveHitch,
    [PracticalKnot.COW]: cowHitch,
    [PracticalKnot.CONSTRICTOR]: constrictor,
    [PracticalKnot.TURNS]: () => turns(2 * TURN),
    [PracticalKnot.HALF_HITCHES]: halfHitches,
    [PracticalKnot.NOOSE]: noose,
    [PracticalKnot.EIGHT_LOOP]: eightLoop,
    [PracticalKnot.OVERHAND]: overhand,
    [PracticalKnot.BOWLINE]: bowline,
    [PracticalKnot.EIGHT]: figureEight,
    [PracticalKnot.PRUSIK]: prusik,
    [PracticalKnot.KLEMHEIST]: klemheist,
    [PracticalKnot.TAUT_LINE]: tautLine,
});

/** @param {string} id — PracticalKnot @returns {PracticalSetup} */
export const buildPractical = (id) => BUILDERS[id]();

/**
 * Curva suave (Catmull–Rom) por los puntos, con vértices a distancia 1.
 * @param {number[][]} points
 */
function resampleOpen(points) {
    const fine = [], q = [points[0], ...points, points.at(-1)];
    for (let i = 1; i + 2 < q.length; i++) {
        for (let k = 0; k < SAMPLES; k++) {
            const t = k / SAMPLES;
            fine.push([0, 1, 2].map((c) => {
                const [a, b, d, e] = [q[i - 1][c], q[i][c], q[i + 1][c], q[i + 2][c]];
                return b + t / 2 * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * b - a - 3 * d + e)));
            }));
        }
    }
    const result = [fine[0]];
    for (const point of fine) {
        const gap = () => Math.hypot(...point.map((v, c) => v - result.at(-1)[c]));
        for (let length = gap(); length >= 1; length = gap()) {
            result.push(result.at(-1).map((v, c) => v + (point[c] - v) / length));
        }
    }
    return result;
}

/**
 * Puntos sobre una recta, sin el inicial.
 * @param {number[]} from
 * @param {number[]} direction — unitaria
 * @param {number} length
 */
function straight(from, direction, length) {
    const count = Math.ceil(length / STRAIGHT_PIECE);
    return Array.from({length: count}, (_, k) => from.map((v, c) => v + direction[c] * length * (k + 1) / count));
}

/**
 * Le agrega a un nudo hecho las dos partes rectas.
 * @param {number[][]} points
 * @param {number[]} loadWay — hacia dónde sale la primera
 * @param {number[]} tailWay — ídem, la última
 * @param {number} firm — largo de la primera
 */
const withEnds = (points, loadWay, tailWay, firm) => resampleOpen([
    ...straight(points[0], loadWay, firm).reverse(), ...points, ...straight(points.at(-1), tailWay, TAIL)]);

/** Vueltas alrededor del poste, sin nada que las trabe. @param {number} angle — radianes @returns {PracticalSetup} */
function turns(angle) {
    const count = Math.ceil(angle / 0.25), height = 1.35 * D * angle / TURN;
    const points = Array.from({length: count + 1}, (_, k) => {
        const a = angle * k / count;
        return [AROUND_POST * Math.cos(a), AROUND_POST * Math.sin(a), height * (k / count - 0.5)];
    });
    const load = [0, -1, 0], tail = [-Math.sin(angle), Math.cos(angle), 0];
    return {
        strands: [withEnds(points, load, tail, FIRM)], loads: [load, null], tails: [null, tail], post: POST_RADIUS,
        twists: false,
    };
}

/**
 * Ballestrinque alrededor de un eje: dos vueltas, y en el frente la diagonal pasa por arriba de las dos puntas.
 * @param {number} radius — hasta el centro de la cuerda
 * @param {number} half — radianes: la mitad de lo que ocupa el frente
 * @param {number} [extra] — vueltas de más antes de cruzar, cada una más abajo
 * @returns {number[][]} ángulo, radio y altura de cada punto
 */
function cloveAround(radius, half, extra = 0) {
    const height = 1.6 * D, inner = 0.55 * D, points = [], pitch = 1.08 * D, start = extra * TURN;
    const piece = (from, to, low, high, over) => {
        const count = Math.ceil((to - from) / 0.2);
        for (let k = 0; k < count; k++) {
            const u = k / count, lift = over ? 1.25 * D * Math.sin(Math.PI * u) ** 0.7 : 0;
            points.push([from + u * (to - from), radius + lift, low + u * u * (3 - 2 * u) * (high - low)]);
        }
    };
    piece(-half, half, -inner, -inner, false);
    const lowest = -height - extra * pitch;
    for (let k = 0; k < extra; k++) {
        const from = k * TURN, low = -height - k * pitch;
        piece(from + half, from + TURN - half, k === 0 ? -inner : low + pitch, low, false);
        piece(from + TURN - half, from + TURN + half, low, low, false);
    }
    piece(start + half, start + TURN - half, extra ? lowest + pitch : -inner, lowest, false);
    piece(start + TURN - half, start + TURN + half, lowest, height, true);
    piece(start + TURN + half, start + 2 * TURN - half, height, inner, false);
    piece(start + 2 * TURN - half, start + 2 * TURN + half, inner, inner, false);
    points.push([start + 2 * TURN + half, radius, inner]);
    return points;
}

/** @returns {PracticalSetup} */
function cloveHitch() {
    const half = 0.95, sin = Math.sin(half), cos = Math.cos(half);
    const points = cloveAround(AROUND_POST + 0.1, half).map(([a, r, z]) => [r * Math.cos(a), r * Math.sin(a), z]);
    const load = [-sin, -cos, 0], tail = [-sin, cos, 0];
    return {
        strands: [withEnds(points, load, tail, FIRM)], loads: [load, null], tails: [null, tail], post: POST_RADIUS,
        twists: false,
    };
}

/**
 * Presilla de alondra: una vuelta al poste, y la otra al revés. Por el frente las une un tramo, el puente, y las dos
 * puntas salen juntas por debajo de él.
 * @returns {PracticalSetup}
 */
function cowHitch() {
    const half = 0.95, radius = AROUND_POST + 0.1, height = 1.7 * D, inner = 0.55 * D, count = 32;
    const end = TURN - 0.35, over = 1.25 * D, bridge = radius + over + 0.1;
    const at = (angle, r, z) => [r * Math.cos(angle), r * Math.sin(angle), z];
    // La vuelta de abajo: se aleja de la del medio, y al volver al frente se levanta para pasar por encima
    const first = Array.from({length: count + 1}, (_, k) => {
        const angle = -half + (end + half) * k / count, u = Math.max(0, (angle - half) / (TURN - 2 * half));
        const away = Math.min(1, u), lift = over * Math.max(0, (angle - TURN + half) / (half + end - TURN));
        return at(angle, radius + lift, -inner - away * away * (3 - 2 * away) * (height - inner));
    });
    const way = [-Math.sin(half), -Math.cos(half), 0];
    return {
        strands: [withEnds([
            ...first, at(0, bridge, -0.6 * height), at(0.05, bridge, 0), at(0, bridge, 0.6 * height),
            ...first.toReversed().map(([x, y, z]) => [x, y, -z]),
        ], way, way, FIRM)],
        loads: [way, null], tails: [null, way], post: POST_RADIUS, twists: false,
    };
}

/**
 * Constrictor: un ballestrinque en que las dos puntas, debajo de la diagonal, se retuercen una vuelta entre sí.
 * @returns {PracticalSetup}
 */
function constrictor() {
    const half = 1.15, radius = AROUND_POST + 0.1, height = 1.75 * D, inner = 0.6 * D, points = [];
    const at = (angle, r, z) => [r * Math.cos(angle), r * Math.sin(angle), z];
    const smooth = (u) => u * u * (3 - 2 * u);
    /**
     * Una de las puntas en el frente: media hélice por afuera de la otra, y media por adentro.
     * @param {number} side — −1 la de abajo, 1 la de arriba
     */
    const twisted = (side) => Array.from({length: 17}, (_, k) => {
        const u = k / 16, turn = TURN * u, lift = inner * Math.min(1, 5 * Math.min(u, 1 - u));
        return at(half * (2 * u - 1), radius + lift - side * inner * Math.sin(turn), side * inner * Math.cos(turn));
    });
    const piece = (from, to, low, high, lift) => {
        const count = Math.ceil((to - from) / 0.2);
        for (let k = 1; k < count; k++) {
            const u = k / count;
            points.push(at(from + u * (to - from), radius + lift * Math.sin(Math.PI * u) ** 0.6,
                low + smooth(u) * (high - low)));
        }
    };
    points.push(...twisted(-1));
    piece(half, TURN - half, -inner, -height, 0);
    piece(TURN - half, TURN + half, -height, height, 2.3 * D);
    piece(TURN + half, 2 * TURN - half, height, inner, 0);
    points.push(...twisted(1));
    const load = [-Math.sin(half), -Math.cos(half), 0], tail = [-Math.sin(half), Math.cos(half), 0];
    return {
        strands: [withEnds(points, load, tail, FIRM)], loads: [load, null], tails: [null, tail], tightened: true,
        post: POST_RADIUS, twists: false,
    };
}

/**
 * Lazo corredizo: rodea el poste, y la punta se ata con un nudo simple alrededor de la cuerda firme, que corre por
 * adentro.
 * @returns {PracticalSetup}
 */
function noose() {
    const wide = 1.6 * AROUND_POST, inner = 0.85 * D, outer = 2.1 * D, near = -20, far = -28, firmX = -46;
    // Por dentro del nudo pasan tres partes, repartidas en un triángulo: la firme, la que llega del lazo, y la cola
    const [firm, arriving, tail] = [90, 210, 330].map((angle) => angle * DEGREE), axis = wide - inner;
    const at = (x, radius, angle) => [x, axis + radius * Math.sin(angle), radius * Math.cos(angle)];
    const around = Array.from({length: 13}, (_, k) => {
        const angle = Math.PI / 2 - Math.PI * k / 12;
        return [wide * Math.cos(angle), wide * Math.sin(angle), 0];
    });
    const count = 16, sweep = tail - arriving + TURN;
    const coil = Array.from({length: count + 1}, (_, k) => (
        at(far + (near - far - D) * k / count, outer, arriving + sweep * k / count)));
    return {
        strands: [resampleOpen([
            at(firmX, inner, firm), at(far, inner, firm), at(near, inner, firm), [near / 2, wide, 0], ...around,
            [-6, -wide, 0], [-11, -wide + 2, 0], at(near + 2, inner, arriving), at(far + 1, inner, arriving), ...coil,
            at(near - 1, inner + 0.6, tail), at(near - 4, inner, tail), at(far, inner, tail),
            at(far - TAIL, inner, tail)])],
        loads: [[-1, 0, 0], null], tails: [null, [-1, 0, 0]], post: POST_RADIUS, twists: false,
    };
}

/** Hasta dónde llega el nudo que se ata sobre la cuerda firme, desde el poste, y dónde empieza ella. */
const HITCH_X = -17, FIRM_X = -44;
/** Radio al que va la cuerda cuando rodea a otra, con algo de lugar; y las vueltas del tensor. */
const AROUND_ROPE = 2 * ROPE_RADIUS + 0.15, HITCH_WRAPS = 3;

/**
 * La cuerda firme llega al poste, lo rodea, y la punta vuelve a atarse alrededor de ella.
 * @param {number} wraps — media vuelta al poste, más las enteras que se pidan
 * @param {number[][]} hitch — alrededor de la firme: ángulo, radio, y cuánto se aleja del poste
 * @param {number[]} tail — hacia dónde sale la cola
 * @returns {number[][]}
 */
function backToFirm(wraps, hitch, tail) {
    const angle = Math.PI + TURN * wraps, count = Math.ceil(angle / 0.25), drop = wraps && 1.1 * D * (wraps + 0.5);
    const around = Array.from({length: count + 1}, (_, k) => {
        const a = Math.PI / 2 - angle * k / count;
        return [AROUND_POST * Math.cos(a), AROUND_POST * Math.sin(a), -drop * k / count];
    });
    // Se la rodea en sentido contrario al del ángulo, para que la punta llegue desde el poste sin doblarse de más
    const points = hitch.map(([a, r, away]) => [
        HITCH_X - away, AROUND_POST + r * Math.cos(a), r * Math.sin(a)]);
    // Se acerca por abajo, a la altura donde empieza: derecho desde el poste atravesaría las otras vueltas
    const [x, , z] = points[0], below = [[x + 5, -AROUND_POST - 0.4, (z - drop) / 2], [x + 0.6, -AROUND_POST + 1.2, z],
        [x, -AROUND_POST + 4, z]];
    return resampleOpen([
        [FIRM_X, AROUND_POST, 0], ...straight([FIRM_X, AROUND_POST, 0], [1, 0, 0], -FIRM_X - 1), ...around,
        [-5, -AROUND_POST, -drop], ...below, ...points, ...straight(points.at(-1), tail, TAIL)]);
}

/** Vuelta redonda y dos cotes: los dos cotes son un ballestrinque sobre la propia cuerda. @returns {PracticalSetup} */
function halfHitches() {
    const half = 1.25, turned = -Math.PI / 2 + half, exit = turned + half;
    const hitch = cloveAround(AROUND_ROPE, half).map(([a, r, z]) => [a + turned, r, z]);
    const tail = [0, -Math.sin(exit), Math.cos(exit)];
    return {
        strands: [backToFirm(1, hitch, tail)], loads: [[-1, 0, 0], null], tails: [null, tail], post: POST_RADIUS,
        twists: false,
    };
}

/**
 * Tensor: como los dos cotes, con una vuelta más del lado del poste. Con carga se agarra a la cuerda firme; sin ella se
 * lo corre, y el lazo cambia de tamaño.
 * @returns {PracticalSetup}
 */
function tautLine() {
    const half = 1.25, turned = -Math.PI / 2 + half, exit = turned + half;
    const hitch = cloveAround(AROUND_ROPE, half, 1).map(([a, r, z]) => [a + turned, r, z]);
    const tail = [0, -Math.sin(exit), Math.cos(exit)], strand = backToFirm(0, hitch, tail);
    // Lo que rodea a la firme mide lo mismo que su espiral: son los últimos vértices antes de la cola
    const to = strand.length - 1 - TAIL;
    return {
        strands: [strand], loads: [[-1, 0, 0], null], tails: [null, tail], post: POST_RADIUS,
        hitch: {from: to - Math.round(HITCH_WRAPS * TURN * AROUND_ROPE), to}, twists: false,
    };
}

/** El nudo simple en medio de una cuerda, según el trébol abierto de Shastri. @returns {PracticalSetup} */
function overhand() {
    const points = [];
    for (let t = -2.12; t <= 2.121; t += 0.08) {
        points.push([3.6 * (t ** 3 - 3 * t), 3.6 * (t ** 4 - 4 * t * t), 0.9 * (t ** 5 - 10 * t)]);
    }
    const [x, y, z] = points.at(-1), end = [[x + 6, y + 6, 0.6 * z], [x + 13, y + 7, 0], [x + 20, y + 7, 0]];
    const strand = resampleOpen([...end.map(([a, b, c]) => [-a, b, -c]).reverse(), ...points, ...end]);
    return {strands: [strand], loads: [[-1, 0, 0], [1, 0, 0]], tails: [null, null], post: 0, twists: false};
}

/** El ocho en medio de una cuerda: el nudo cerrado, abierto por su punto más alejado. @returns {PracticalSetup} */
function figureEight() {
    const size = 4.2, height = 3.4, gap = 0.2, count = 60;
    const points = Array.from({length: count + 1}, (_, k) => {
        const t = gap + (TURN - 2 * gap) * k / count, radius = size * (2 + Math.cos(2 * t));
        return [radius * Math.sin(3 * t), -radius * Math.cos(3 * t), height * Math.sin(4 * t)];
    });
    const [x, y] = points[0], end = [[x + 1, y - 3.5, 0], [x + 7, y - 6, 0], [x + 14, y - 6, 0], [x + 22, y - 6, 0]];
    const strand = resampleOpen([...end.map(([a, b, c]) => [-a, b, c]).reverse(), ...points.reverse(), ...end]);
    return {strands: [strand], loads: [[-1, 0, 0], [1, 0, 0]], tails: [null, null], post: 0, twists: false};
}

/**
 * Ocho doble: un ocho, la vuelta al poste, y la punta que vuelve por el mismo camino, al lado. Es el lazo con que se
 * ata la cuerda al arnés.
 * @returns {PracticalSetup}
 */
function eightLoop() {
    // Una hebra sobre la otra: de costado, el ocho tendría que ser casi la mitad más largo para que entraran las dos
    const size = 2.9, ring = 1.7, height = 3.4, gap = 0.25, count = 90, beside = 0.55 * D, near = -11, ends = 8;
    const middle = Array.from({length: count + 1}, (_, k) => {
        const t = gap + (TURN - 2 * gap) * k / count, radius = size * (ring + Math.cos(2 * t));
        return [radius * Math.sin(3 * t), -radius * Math.cos(3 * t), height * Math.sin(4 * t)];
    });
    const [x, y] = middle[0], level = y - 5, end = [[x + 1.5, y - 3, 0], [x + 5, level, 0], [x + 7, level, 0]];
    // El camino del ocho, con el poste a la derecha
    const path = resampleOpen([...end.map(([a, b, c]) => [-a, b, c]).reverse(), ...middle.reverse(), ...end])
        .map(([a, b, c]) => [a - x - 7 + near, b - level, c]);
    const parallel = (side) => path.map((point, k) => {
        const from = path[Math.max(0, k - 1)], to = path[Math.min(path.length - 1, k + 1)];
        const along = unit(to.map((v, c) => v - from[c])), up = cross(along, unit([-along[1], along[0], 0]));
        return point.map((v, c) => v + side * beside * up[c]);
    });
    const wide = 1.1 * AROUND_POST;
    // Desde donde la recta que viene del nudo toca la vuelta al poste
    const touch = Math.PI - Math.acos(-wide / near);
    const around = Array.from({length: 13}, (_, k) => {
        const angle = touch * (1 - k / 6);
        return [wide * Math.cos(angle), wide * Math.sin(angle), beside * (1 - k / 6)];
    });
    const left = [-1, 0, 0], going = parallel(1), coming = parallel(-1).reverse();
    return {
        strands: [resampleOpen([
            ...straight(going[0], left, ends).reverse(), ...going, ...around, ...coming,
            ...straight(coming.at(-1), left, ends),
        ])],
        loads: [left, null], tails: [null, left], post: POST_RADIUS, twists: false,
    };
}

/** Las dos partes del as de guía que se enlazan: la vuelta de la cuerda firme, y el seno que hace la punta. */
const BOWLINE_TURN = Object.freeze([
    [-48, 0, 0], [-36, 0, 0], [-30, 0, -0.4], [-26, -1, -0.8], [-23, -4, -0.4], [-22.5, -7, 0], [-25, -10.5, 0],
    [-29, -9.5, 0], [-31, -6, 0], [-30, -2.5, 1.4], [-28.5, 0, 2.2], [-26, 3, 1.6], [-20, 5.5, 0],
]);
const BOWLINE_BIGHT = Object.freeze([
    [-17, -8.5, -1.6], [-22.5, -7.9, -2.5], [-26.5, -7.7, 0], [-31, -7.6, 2.5], [-36, -7, 1.5], [-39.5, -3.5, -1.5],
    [-40, 0, -2.4], [-39.5, 3, -1.5], [-37.5, 4.6, 0], [-35.5, 3, 1.5], [-35, 0, 2.4], [-34.5, -3, 2.6],
    [-31, -4.8, 2.5], [-26.5, -5, 0], [-22.5, -5, -2.5], [-18, -4.4, -2.2], [-13, -3, -2.4], [-9, -2.6, -2.4],
]);

/**
 * As de guía: la cuerda firme hace una vuelta que se cruza por encima de sí misma. La punta entra por ahí desde abajo,
 * pasa por detrás de la firme y vuelve a salir por donde entró: queda adentro del lazo.
 * @returns {PracticalSetup}
 */
function bowline() {
    const wide = 1.5 * AROUND_POST;
    const around = Array.from({length: 13}, (_, k) => {
        const angle = Math.PI / 2 - Math.PI * k / 12;
        return [wide * Math.cos(angle), wide * Math.sin(angle), 0];
    });
    return {
        strands: [resampleOpen([
            [-60, 0, 0], ...BOWLINE_TURN, [-8, wide - 0.5, 0], ...around, [-8, -wide - 0.5, 0], ...BOWLINE_BIGHT])],
        loads: [[-1, 0, 0], null], tails: [null, [1, 0, 0]], post: POST_RADIUS, twists: false,
    };
}

/**
 * Prusik: un cordín que da vueltas a una cuerda más gruesa, la mitad para cada lado, y sale por el medio, debajo del
 * tramo que las une. Se lo ata con un anillo; acá está cortado, y se tira de las dos puntas a la vez.
 * @returns {PracticalSetup}
 */
function prusik() {
    const radius = PRUSIK_ROPE + ROPE_RADIUS + 0.1, wraps = PRUSIK_WRAPS, pitch = 1.12 * D, count = 16 * wraps;
    const at = (r, angle, z) => [r * Math.sin(angle), -r * Math.cos(angle), z], out = radius + 1.15 * D;
    // Desde la salida, en el medio, hasta la vuelta de más arriba
    const half = Array.from({length: count + 1}, (_, k) => {
        const turn = k / count;
        return at(radius, 0.5 + (TURN * wraps - 1) * turn, pitch * (0.55 + (wraps - 0.1) * turn));
    });
    const top = half.at(-1)[2], flip = ([x, y, z]) => [x, y, -z];
    // Las dos pasan por debajo del puente, y recién después bajan, una al lado de la otra
    const exit = [
        at(radius, 0, 0.55 * pitch), at(radius + 0.6, -0.55, 0.55 * pitch), at(radius + 3, -0.75, 0.5 * pitch),
    ];
    const down = (r, z) => [at(r, -0.7, z - 4), at(r, -0.65, z - 12), at(r, -0.65, z - 20), at(r, -0.65, z - 28)];
    const bridge = [at(radius + 0.7, -0.15, top + 0.3), at(out, 0.1, top - 1.2), at(out, 0.15, top / 2)];
    return {
        strands: [resampleOpen([
            ...down(radius + 7, 0).toReversed(), ...exit.toReversed(), ...half, ...bridge, at(out, 0.15, 0),
            ...bridge.toReversed().map(flip), ...half.toReversed().map(flip), ...exit.map(flip),
            ...down(radius + 4.6, -2)])],
        loads: [[0, 0, -1], [0, 0, -1]], tails: [null, null], post: PRUSIK_ROPE, bars: PRUSIK_BARS,
        twists: false,
    };
}

/**
 * Klemheist: el cordín, doblado, da vueltas a la cuerda gruesa hacia abajo, con las dos hebras a la par. Después las
 * dos suben por afuera, pasan por el seno que quedó arriba, y de ahí cuelga la carga.
 * @returns {PracticalSetup}
 */
function klemheist() {
    const radius = PRUSIK_ROPE + ROPE_RADIUS + 0.1, pitch = 1.1 * D, wraps = 1.5, count = Math.ceil(16 * wraps);
    // Dónde empiezan las vueltas, y el medio del seno: queda un poco más arriba, para no tocarlas
    const top = 6, eye = top + 1.7;
    const [first, second] = [1, -1].map((side) => {
        const out = side > 0 ? -4.1 : -6.4, start = top + side * pitch / 2;
        const helix = Array.from({length: count}, (_, k) => {
            const turn = wraps * (k + 1) / count, angle = TURN * turn;
            return [radius * Math.sin(angle), -radius * Math.cos(angle), start - 2 * pitch * turn];
        });
        const low = start - 2 * pitch * wraps;
        return [
            [-4, -radius - 0.4, eye + side * 2.3], [-1.5, -radius, (eye + top) / 2 + side * 1.4], [0, -radius, start],
            ...helix,
            [out + 1, radius + 0.1, low], [out, radius + 0.1, low + 1.5], [out, radius + 0.1, eye - 2.5],
            [out, radius - 0.6, eye - 0.4], [out, 0, eye], [out, -radius, eye], [out, -radius - 2.6, eye - 0.8],
            [out, -radius - 4, top - 4], [out, -radius - 5, top - 12], [out, -radius - 5, top - 20],
            [out, -radius - 5, top - 30],
        ];
    });
    const bight = [[-7, -radius - 0.4, eye + 2.4], [-9, -radius - 0.4, eye], [-7, -radius - 0.4, eye - 2.4]];
    return {
        strands: [resampleOpen([...first.toReversed(), ...bight, ...second])],
        loads: [[0, 0, -1], [0, 0, -1]], tails: [null, null], post: PRUSIK_ROPE, bars: PRUSIK_BARS, twists: false,
    };
}

/**
 * Dos cuerdas unidas por dos medios nudos, uno sobre otro: el llano, o el de la abuela.
 * @param {boolean} same — si los dos giran para el mismo lado
 * @returns {PracticalSetup}
 */
function bend(same) {
    const radius = 0.56 * D, half = 6.5, height = 1.9 * D, count = 18;
    /**
     * Un medio nudo: una vuelta y media sobre un eje horizontal.
     * @param {number} y
     * @param {number} spin — 1 o −1
     * @param {number} from — x donde empieza
     */
    const halfKnot = (y, spin, from) => Array.from({length: count + 1}, (_, k) => {
        const a = Math.PI * (1 + 3 * k / count);
        return [from * (1 - 2 * k / count), y + radius * Math.cos(a), spin * radius * Math.sin(a)];
    });
    const strands = [1, -1].map((side) => {
        const turn = side * (half + 3.4), away = [-side, 0, 0];
        return withEnds([
            ...halfKnot(-height, side, -side * half), [turn, -height * 0.45, 0], [turn, height * 0.45, 0],
            ...halfKnot(height, same ? -side : side, side * half),
        ], away, away, BEND_FIRM);
    });
    return {
        strands, loads: [[-1, 0, 0], null, [1, 0, 0], null], tails: [null, [-1, 0, 0], null, [1, 0, 0]],
        post: 0, twists: true,
    };
}

/**
 * El nudo ladrón: el mismo dibujo que el llano, pero a la segunda cuerda se la carga por la otra punta. Las dos colas
 * quedan en diagonal, y no del mismo lado. Con el dibujo del de la abuela sale el peor de los cuatro.
 * @param {boolean} same — si los dos medios nudos giran para el mismo lado, como en el de la abuela
 * @returns {PracticalSetup}
 */
function thief(same) {
    const base = bend(same), [first, second] = base.strands, extra = BEND_FIRM - TAIL;
    // La punta que ahora se carga necesita el largo de las cargadas; la que pasa a ser cola lo pierde
    const longer = [...straight(second.at(-1), [1, 0, 0], extra).reverse(), ...second.toReversed()];
    return {...base, strands: [first, resampleOpen(longer).slice(0, -extra)]};
}

/**
 * Vuelta de escota: el as de guía, cortado por el lazo. Una cuerda se dobla en un seno; la otra entra por él, lo rodea
 * y se cruza consigo misma.
 * @returns {PracticalSetup}
 */
function sheetBend() {
    const right = [1, 0, 0], left = [-1, 0, 0], shift = 30;
    const centered = (points) => points.map(([x, y, z]) => [x + shift, y, z]);
    const bight = centered(BOWLINE_BIGHT), around = centered(BOWLINE_TURN);
    return {
        strands: [withEnds(bight, right, right, FIRM), withEnds(around, left, right, FIRM)],
        loads: [right, null, left, null], tails: [null, right, null, right], anchor: 2, post: 0,
        twists: true,
    };
}

/**
 * Doble pescador: cada cuerda da dos vueltas alrededor de la otra y de sí misma, y vuelve por adentro de ellas. Al
 * cargarlo, los dos nudos corren hasta apoyarse uno contra el otro.
 * @returns {PracticalSetup}
 */
function doubleFisherman() {
    const inner = 0.85 * D, outer = 2 * D, near = 2, far = 11, count = 28;
    // Por adentro de cada nudo pasan tres partes: la firme de la otra cuerda, la que llega, y la cola
    const [passing, arriving, tail] = [90, 30, 150].map((angle) => angle * DEGREE), sweep = tail - arriving + 2 * TURN;
    const at = (x, radius, angle) => [x, radius * Math.sin(angle), radius * Math.cos(angle)];
    const coil = Array.from({length: count + 1}, (_, k) => (
        at(far + (near - far + D) * k / count, outer, arriving + sweep * k / count)));
    const strand = resampleOpen([
        at(-far - FIRM, inner, passing), at(-far, inner, passing), at(-near, inner, passing),
        at(near, inner, arriving), at(far - 1, inner, arriving), ...coil, at(near + 1, inner + 0.6, tail),
        at(near + 4, inner, tail), at(far, inner, tail), at(far + TAIL, inner, tail)]);
    return {
        strands: [strand, strand.map(([x, y, z]) => [-x, -y, z])], loads: [[-1, 0, 0], null, [1, 0, 0], null],
        tails: [null, [1, 0, 0], null, [-1, 0, 0]], post: 0, twists: true,
    };
}

/**
 * Zepelín: dos lazos, uno sobre otro y simétricos respecto del centro. Cada punta rodea los bordes de los dos y sale
 * por el agujero común, una para arriba y la otra para abajo.
 * @returns {PracticalSetup}
 */
function zeppelin() {
    const wide = 4.2, layer = 1.15, over = layer + 1.15 * D, beside = 1.15, firm = 8;
    // La primera, como un 6: la firme baja por la izquierda, y la punta la cruza por encima
    const loop = [
        [-wide, wide + firm, layer], [-wide, wide, layer], [-wide, 0, layer], [-0.71 * wide, -0.71 * wide, layer],
        [0, -wide, layer], [0.71 * wide, -0.71 * wide, layer], [wide, 0, layer], [0.71 * wide, 0.75 * wide, layer],
        [0, wide, layer + 0.5], [-wide, wide, over], [-1.6 * wide, 0.75 * wide, over - 0.4],
        [-1.85 * wide, 0.3 * wide, 0], [-1.5 * wide, 0, -over + 0.4], [-wide, 0, -over], [-0.55 * wide, 0, -over],
        [-beside, 0, -layer], [-beside, 0, over],
    ];
    // Acostado: la firme sale para la izquierda
    const flat = loop.map(([x, y, z]) => [-y, x, z]), left = [-1, 0, 0], up = [0, 0, 1];
    const strand = withEnds(flat, left, up, BEND_FIRM - firm);
    return {
        strands: [strand, strand.map((point) => point.map((v) => -v))],
        loads: [left, null, [1, 0, 0], null], tails: [null, up, null, [0, 0, -1]], post: 0, twists: true,
    };
}

/**
 * Mariposa: el lazo de los escaladores, cortado. Las dos cuerdas se retuercen una vuelta y dejan un ojo; las puntas
 * bajan por el frente, pasan por detrás de todo y salen por el ojo.
 * @returns {PracticalSetup}
 */
function butterfly() {
    const eye = 3.4, top = 9, layer = 1.15, over = 3.6, beside = 1.15, middle = 3;
    const strands = [1, -1].map((side) => {
        // Al retorcerse, una pasa por arriba en un cruce y por abajo en el otro
        const twisted = [
            [-8, -2, 0], [-3.5, -1.6, 0.8], [0, 0, layer], [0.8 * eye, 0.24 * top, 0.7], [eye, 0.5 * top, 0],
            [0.8 * eye, 0.76 * top, -0.7], [0, top, -layer], [-0.9 * eye, top + 2, -0.5],
        ].map(([x, y, z]) => [side * x, y - middle, side * z]);
        const folded = [
            [-1.3 * eye, top + 3.5, 1.8], [-1.1 * eye, top + 2, over + 0.6], [-eye, 0.5 * top, over], [-eye, -2, over],
            [-eye, -5, 1.8], [-0.9 * eye, -5, -1.8], [-0.6 * eye, -2, -over], [-beside, 2, -over],
            [-beside, 0.5 * top, -1], [-beside, 0.5 * top + 0.3, over],
        ].map(([x, y, z]) => [side * x, y - middle, z]);
        return withEnds([...twisted, ...folded], [-side, 0, 0], [0, 0, 1], BEND_FIRM - 6);
    });
    const out = [0, 0, 1];
    return {
        strands, loads: [[-1, 0, 0], null, [1, 0, 0], null], tails: [null, out, null, out], anchor: 2, post: 0,
        twists: true,
    };
}

/**
 * Carrick: una trenza chata de ocho cruces, en la que cada cuerda pasa una vez por arriba y otra por abajo. Es la mitad
 * de una cabeza de turco por cuerda; las dos partes firmes salen en diagonal.
 * @returns {PracticalSetup}
 */
function carrick() {
    const size = 3.6, height = 1.35, count = 60, from = 0.2 * Math.PI, to = 2.8 * Math.PI;
    const weave = Array.from({length: count + 1}, (_, k) => {
        const t = from + (to - from) * k / count, radius = size * (2 + Math.cos(4 * t / 3));
        return [radius * Math.cos(t), radius * Math.sin(t), height * Math.sin(8 * t / 3)];
    });
    const side = 3 * size, corner = [[side, 2.2 * size, 0], [side, 3.4 * size, 0]];
    const points = [...corner.toReversed(), ...weave, ...corner.map(([x, y, z]) => [-x, y, z])];
    const left = [-1, 0, 0], strand = withEnds(points.map(([x, y, z]) => [-y, x, z]), left, left, BEND_FIRM - 6);
    return {
        strands: [strand, strand.map(([x, y, z]) => [-x, -y, z])],
        loads: [left, null, [1, 0, 0], null], tails: [null, left, null, [1, 0, 0]], post: 0, twists: true,
    };
}
