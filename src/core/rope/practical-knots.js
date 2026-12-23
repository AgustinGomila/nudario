/**
 * practical-knots.js — Los nudos que se atan en una cuerda de verdad: su forma inicial, floja, y de dónde se tira.
 *
 * El poste está sobre el eje z.
 */

import {DEGREE} from '../geometry/rotation.js';
import {ROPE_RADIUS} from './contacts.js';

/** @enum {string} */
export const PracticalKnot = Object.freeze({
    REEF: 'llano', GRANNY: 'abuela', THIEF: 'ladron', SHEET: 'escota', FISHERMAN: 'pescador',
    CLOVE: 'ballestrinque', CONSTRICTOR: 'constrictor', TURNS: 'vueltas', NOOSE: 'corredizo', BOWLINE: 'as-de-guia',
    OVERHAND: 'simple', EIGHT: 'ocho', PRUSIK: 'prusik',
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
 * @property {boolean} twists — si hace falta la torsión: ver docs/architecture.md
 */

/** Por PracticalKnot. @type {Readonly<Record<string, () => PracticalSetup>>} */
const BUILDERS = Object.freeze({
    [PracticalKnot.REEF]: () => bend(false),
    [PracticalKnot.GRANNY]: () => bend(true),
    [PracticalKnot.THIEF]: thief,
    [PracticalKnot.SHEET]: sheetBend,
    [PracticalKnot.FISHERMAN]: doubleFisherman,
    [PracticalKnot.CLOVE]: cloveHitch,
    [PracticalKnot.CONSTRICTOR]: constrictor,
    [PracticalKnot.TURNS]: () => turns(2 * TURN),
    [PracticalKnot.NOOSE]: noose,
    [PracticalKnot.OVERHAND]: overhand,
    [PracticalKnot.BOWLINE]: bowline,
    [PracticalKnot.EIGHT]: figureEight,
    [PracticalKnot.PRUSIK]: prusik,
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
 * @returns {number[][]} ángulo, radio y altura de cada punto
 */
function cloveAround(radius, half) {
    const height = 1.6 * D, inner = 0.55 * D, points = [];
    const piece = (from, to, low, high, over) => {
        const count = Math.ceil((to - from) / 0.2);
        for (let k = 0; k < count; k++) {
            const u = k / count, lift = over ? 1.25 * D * Math.sin(Math.PI * u) ** 0.7 : 0;
            points.push([from + u * (to - from), radius + lift, low + u * u * (3 - 2 * u) * (high - low)]);
        }
    };
    piece(-half, half, -inner, -inner, false);
    piece(half, TURN - half, -inner, -height, false);
    piece(TURN - half, TURN + half, -height, height, true);
    piece(TURN + half, 2 * TURN - half, height, inner, false);
    piece(2 * TURN - half, 2 * TURN + half, inner, inner, false);
    points.push([2 * TURN + half, radius, inner]);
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
 * quedan en diagonal, y no del mismo lado.
 * @returns {PracticalSetup}
 */
function thief() {
    const reef = bend(false), [first, second] = reef.strands, extra = BEND_FIRM - TAIL;
    // La punta que ahora se carga necesita el largo de las cargadas; la que pasa a ser cola lo pierde
    const longer = [...straight(second.at(-1), [1, 0, 0], extra).reverse(), ...second.toReversed()];
    return {...reef, strands: [first, resampleOpen(longer).slice(0, -extra)]};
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
