/**
 * diagram-code.js — Un diagrama escrito en pocas letras, y sus curvas en el plano.
 *
 * Es el código de Dowker: al recorrer las cuerdas se numeran los pasos por los cruces, y cada cruce junta uno impar con
 * uno par. Alcanza con decir, en orden, el par de cada impar: «bca» es 4 6 2, el trébol. Una mayúscula avisa que ahí la
 * cuerda deja de alternar, y una barra separa las cuerdas de un enlace. Un nudo atado a continuación de otro se agrega
 * con su propio código, después de un «+», o de un «-» si va su imagen en el espejo: «bca-bca».
 *
 * El código no dice cómo se cruzan las hebras en el papel, pero solo hay una manera que entra en el plano, y su imagen
 * en el espejo. Con ella se ubica todo con círculos que se tocan: uno por cruce, uno por tramo y uno por región.
 */

import {BOARD} from './drawing.js';

/** Código de la letra «a», que es el par 2. */
const FIRST_LETTER = 'a'.charCodeAt(0);
/** Los radios se ajustan hasta que los ángulos alrededor de cada círculo cierren con este error, en radianes. */
const TOLERANCE = 1e-4, MOST_ROUNDS = 3000;
/** Pasadas en las que se reparte el lugar: con más, ya casi no cambia. */
const SPREADING_ROUNDS = 10;
/** Lo que ocupa el dibujo, respecto del lado del cuadro. */
const FILL = 0.9;
/** Puntos entre un centro y el siguiente. */
const STEPS = 6;

/**
 * Un cruce, por los tramos que llegan y salen: el tramo k va del paso k al siguiente de su cuerda.
 * @typedef {Object} CodedCrossing
 * @property {number} odd — su paso impar, contando desde 0: el que ocupa un lugar par
 * @property {number} even
 * @property {boolean} oddOver
 * @property {boolean|null} turned — para qué lado se dibuja; null si lo decide el resto de su nudo
 */

/**
 * @typedef {Object} CodedDiagram
 * @property {number[][]} strands — los pasos de cada cuerda, en orden
 * @property {CodedCrossing[]} crossings
 */

/**
 * @param {string} code
 * @returns {CodedDiagram}
 */
export function readCode(code) {
    const strands = [];
    let count = 0;
    for (const {length} of code.replace(/[+-]/g, '').split('|')) {
        strands.push(Array.from({length: 2 * length}, (_, k) => count + k));
        count += 2 * length;
    }
    const crossings = [];
    for (const piece of code.replaceAll('|', '').split(/(?=[+-])/)) {
        const first = crossings.length;
        [...piece.replace(/[+-]/, '')].forEach((letter, k) => {
            const lower = letter.toLowerCase();
            crossings.push({
                odd: 2 * (first + k), even: 2 * (first + lower.charCodeAt(0) - FIRST_LETTER) + 1,
                oddOver: letter === lower, turned: k === 0 ? piece.startsWith('-') : null,
            });
        });
    }
    return {strands, crossings};
}

/**
 * El diagrama como dibujo: sus cuerdas en el plano y sus cruces.
 * @param {string} code
 * @returns {import('./drawing.js').Drawing}
 */
export function codedDrawing(code) {
    const diagram = readCode(code), {crossings, strands} = diagram, before = previousPasses(strands);
    const corners = planarCorners(crossings, before), centers = packCircles(corners, facesOf(corners));
    const crossingOf = new Map(crossings.flatMap(({odd, even}, k) => [[odd, k], [even, k]]));
    const smooth = strands.map((passes) => throughCenters(passes.flatMap((pass) => (
        [centers[crossingOf.get(pass)], centers[crossings.length + pass]]))));
    const visitOf = (pass) => {
        const curve = strands.findIndex((passes) => passes.includes(pass));
        return {curve, at: 2 * STEPS * strands[curve].indexOf(pass)};
    };
    return {
        curves: smooth, smooth,
        crossings: crossings.map(({odd, even, oddOver}, k) => {
            const [first, second] = [odd, even].map(visitOf);
            return {first, second, firstOver: oddOver, point: centers[k], turn: corners[k][1] === even ? -1 : 1};
        }),
    };
}

/**
 * Los cruces como los da `findCrossings` en un nudo, para calcular sus invariantes sin armar la curva.
 * @param {string} code
 * @returns {{components: number[][], crossings: import('../topology/crossings.js').Crossing[]}}
 */
export function codedTopology(code) {
    const {strands, crossings} = readCode(code), corners = planarCorners(crossings, previousPasses(strands));
    const componentOf = strands.flatMap((passes, c) => passes.map(() => c));
    return {
        components: strands,
        crossings: crossings.map(({odd, even, oddOver}, k) => {
            const [over, under] = oddOver ? [odd, even] : [even, odd];
            return {
                over, under, overComponent: componentOf[over], underComponent: componentOf[under],
                sign: (corners[k][1] === even) === oddOver ? -1 : 1,
            };
        }),
    };
}

/**
 * Por paso: el anterior de su cuerda.
 * @param {number[][]} strands
 * @returns {number[]}
 */
function previousPasses(strands) {
    const before = [];
    for (const passes of strands) passes.forEach((pass, i) => {
        before[pass] = passes.at(i - 1);
    });
    return before;
}

/**
 * Los tramos que salen de cada cruce, en sentido antihorario desde el que sale por el paso impar. El otro par puede ir
 * de dos maneras: se prueban todas hasta que entre en el plano, que es cuando hay dos regiones más que cruces.
 * @param {CodedCrossing[]} crossings
 * @param {number[]} before — de previousPasses()
 * @returns {number[][]} por cruce, cuatro tramos
 */
function planarCorners(crossings, before) {
    const flat = crossings.map(({odd, even}) => [odd, even, before[odd], before[even]]), count = flat.length;
    /** Por punta de tramo, como 4 · cruce + lugar: la otra. */
    const twin = new Int32Array(4 * count), seen = new Map();
    flat.flat().forEach((edge, end) => {
        if (seen.has(edge)) [twin[end], twin[seen.get(edge)]] = [seen.get(edge), end];
        else seen.set(edge, end);
    });
    // El primero de cada nudo se deja fijo: cambiar todos los suyos a la vez da su imagen en el espejo
    const bitsOf = (chosen) => crossings.reduce((bits, crossing, k) => (chosen(crossing) ? bits | 1 << k : bits), 0);
    const fixed = bitsOf(({turned}) => turned !== null), wanted = bitsOf(({turned}) => turned);
    for (let ways = 0; ways < 2 ** count; ways++) {
        if ((ways & fixed) !== wanted || countFaces(twin, ways) !== count + 2) continue;
        return flat.map(([a, b, c, d], k) => (ways >> k & 1 ? [a, d, c, b] : [a, b, c, d]));
    }
    throw new Error('El código no es de un diagrama');
}

/**
 * Cuántas regiones quedan. Dar vuelta un cruce es recorrer sus puntas en el otro sentido.
 * @param {Int32Array} twin — por punta, la otra de su tramo
 * @param {number} ways — un bit por cruce: si está dado vuelta
 */
function countFaces(twin, ways) {
    const visited = new Uint8Array(twin.length);
    let faces = 0;
    for (let start = 0; start < twin.length; start++) {
        if (visited[start]) continue;
        faces++;
        for (let at = start; !visited[at];) {
            visited[at] = 1;
            const far = twin[at], crossing = far >> 2;
            at = 4 * crossing + ((far + (ways >> crossing & 1 ? 1 : 3)) & 3);
        }
    }
    return faces;
}

/**
 * Las regiones del plano, cada una por las esquinas que recorre.
 * @param {number[][]} corners
 * @returns {{crossing: number, edge: number}[][]} cruce, y tramo que sale de él bordeando la región
 */
function facesOf(corners) {
    /** Por tramo: sus dos puntas, como cruce y lugar en él. */
    const ends = [];
    corners.forEach((edges, crossing) => edges.forEach((edge, side) => (ends[edge] ??= []).push({crossing, side})));
    const pending = new Set(corners.flatMap((_, crossing) => [0, 1, 2, 3].map((side) => 4 * crossing + side)));
    const faces = [];
    for (const start of pending) {
        const face = [];
        for (let at = start; pending.delete(at);) {
            const crossing = at >> 2, side = at & 3, edge = corners[crossing][side];
            face.push({crossing, edge});
            const [a, b] = ends[edge], far = a.crossing === crossing && a.side === side ? b : a;
            at = 4 * far.crossing + (far.side + 3) % 4;
        }
        faces.push(face);
    }
    return faces;
}

/**
 * Círculos que se tocan si lo que representan se toca. Quedan afuera la región más grande y, en ronda, los de su borde.
 * @param {number[][]} corners
 * @param {{crossing: number, edge: number}[][]} faces
 * @returns {import('./drawing.js').PlanePoint[]} centros: los cruces, después los tramos y después las regiones
 */
function packCircles(corners, faces) {
    const crossingCount = corners.length, firstFace = 3 * crossingCount, size = firstFace + faces.length;
    const largest = faces.reduce((best, face, f) => (face.length > faces[best].length ? f : best), 0);
    /** Por círculo y vecino: el que sigue a ese vecino, girando alrededor del círculo. */
    const following = Array.from({length: size}, () => new Map());
    faces.forEach((face, f) => face.forEach(({crossing, edge}, i) => {
        const middle = crossingCount + edge, center = firstFace + f, next = face[(i + 1) % face.length].crossing;
        for (const [a, b, c] of [[center, crossing, middle], [center, middle, next]]) {
            following[a].set(b, c);
            following[b].set(c, a);
            following[c].set(a, b);
        }
    }));
    const outside = firstFace + largest, border = new Set(following[outside].keys());
    const around = following.map((turns) => {
        const ring = [turns.keys().next().value];
        while (ring.length < turns.size) ring.push(turns.get(ring.at(-1)));
        return ring;
    });
    const inner = around.map((_, v) => v).filter((v) => v !== outside && !border.has(v));
    const radii = fitRadii(around, inner);
    return fitToBoard(spread(centersOf(around, radii, outside, inner[0]), around, inner));
}

/**
 * Agranda las regiones chicas, que en el empaquetado quedan apretadas en el medio: lleva cada punto de adentro hacia
 * los triángulos más grandes de los que lo rodean. Ninguno se da vuelta, así que el dibujo sigue entrando en el plano.
 * @param {import('./drawing.js').PlanePoint[]} centers — se modifican
 * @param {number[][]} around — vecinos de cada uno, en ronda
 * @param {number[]} inner — los que se mueven
 */
function spread(centers, around, inner) {
    for (let round = 0; round < SPREADING_ROUNDS; round++) {
        for (const v of inner) {
            const ring = around[v].map((a) => centers[a]), from = centers[v];
            const areas = ring.map((a, i) => doubleArea(from, a, ring[(i + 1) % ring.length]));
            const total = areas.reduce((sum, area) => sum + area, 0);
            const wanted = [0, 1].map((c) => areas.reduce((sum, area, i) => (
                sum + area * (from[c] + ring[i][c] + ring[(i + 1) % ring.length][c])), 0) / (3 * total));
            if (ring.every((a, i) => doubleArea(wanted, a, ring[(i + 1) % ring.length]) * total > 0)) {
                centers[v] = wanted;
            }
        }
    }
    return centers;
}

/**
 * El doble del área de un triángulo, con signo según el sentido.
 * @param {import('./drawing.js').PlanePoint} a
 * @param {import('./drawing.js').PlanePoint} b
 * @param {import('./drawing.js').PlanePoint} c
 */
const doubleArea = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/**
 * Los radios con que cada círculo de adentro queda rodeado justo por sus vecinos. Los del borde miden 1.
 * @param {number[][]} around — vecinos de cada uno, en ronda
 * @param {number[]} inner — los que se ajustan
 * @returns {number[]}
 */
function fitRadii(around, inner) {
    const radii = around.map(() => 1);
    for (let round = 0; round < MOST_ROUNDS; round++) {
        let worst = 0;
        for (const v of inner) {
            const ring = around[v], count = ring.length;
            const total = ring.reduce((sum, a, i) => (
                sum + angleAt(radii[v], radii[a], radii[ring[(i + 1) % count]])), 0);
            worst = Math.max(worst, Math.abs(total - 2 * Math.PI));
            // El radio que daría el ángulo justo si todos los vecinos fueran iguales
            const now = Math.sin(total / (2 * count)), wanted = Math.sin(Math.PI / count);
            radii[v] *= now / (1 - now) * (1 - wanted) / wanted;
        }
        if (worst < TOLERANCE) break;
    }
    return radii;
}

/**
 * Ángulo en el centro del primero de tres círculos que se tocan.
 * @param {number} r
 * @param {number} a
 * @param {number} b
 */
const angleAt = (r, a, b) => 2 * Math.asin(Math.sqrt(a * b / ((r + a) * (r + b))));

/**
 * Ubica los círculos de vecino en vecino.
 * @param {number[][]} around
 * @param {number[]} radii
 * @param {number} outside — el que no se ubica
 * @param {number} start — uno de adentro
 * @returns {import('./drawing.js').PlanePoint[]}
 */
function centersOf(around, radii, outside, start) {
    const centers = [], place = (from, to, angle) => {
        const length = radii[from] + radii[to];
        centers[to] = [centers[from][0] + length * Math.cos(angle), centers[from][1] + length * Math.sin(angle)];
    };
    centers[start] = [0, 0];
    place(start, around[start][0], 0);
    const pending = [start, around[start][0]];
    for (const v of pending) {
        const ring = around[v], known = ring.findIndex((a) => centers[a]);
        let angle = Math.atan2(centers[ring[known]][1] - centers[v][1], centers[ring[known]][0] - centers[v][0]);
        // En los del borde, el que queda afuera corta la ronda: se va para los dos lados
        for (const side of [1, -1]) {
            let turned = angle;
            for (let i = 1, last = ring[known]; i < ring.length; i++) {
                const next = ring.at((known + side * i) % ring.length);
                if (next === outside) break;
                turned += side * angleAt(radii[v], radii[last], radii[next]);
                if (!centers[next]) {
                    place(v, next, turned);
                    pending.push(next);
                }
                last = next;
            }
        }
    }
    return centers;
}

/**
 * Lleva el dibujo al medio del cuadro (BOARD).
 * @param {import('./drawing.js').PlanePoint[]} centers
 * @returns {import('./drawing.js').PlanePoint[]}
 */
function fitToBoard(centers) {
    const [low, high] = [-1, 1].map((side) => [0, 1].map((c) => side * Math.max(
        ...centers.filter(Boolean).map((center) => side * center[c]))));
    const scale = FILL * BOARD / Math.max(high[0] - low[0], high[1] - low[1]);
    return centers.map((center) => center.map((v, c) => BOARD / 2 + scale * (v - (low[c] + high[c]) / 2)));
}

/**
 * Curva cerrada que pasa por los centros: de Catmull–Rom, con el largo de cada tramo en cuenta para que no se pase.
 * @param {import('./drawing.js').PlanePoint[]} centers
 * @returns {import('./drawing.js').PlanePoint[]} STEPS puntos por centro
 */
function throughCenters(centers) {
    const n = centers.length;
    return centers.flatMap((p1, i) => {
        const [p0, p2, p3] = [centers.at(i - 1), centers[(i + 1) % n], centers[(i + 2) % n]];
        const [a, b, c] = [[p0, p1], [p1, p2], [p2, p3]].map(([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]) ** 0.5);
        return Array.from({length: STEPS}, (_, k) => {
            const t = k / STEPS;
            return [0, 1].map((axis) => {
                const start = p2[axis] - p1[axis], toward = (from, mid, to, d1, d2) => (
                    b * ((mid - from) / d1 - (to - from) / (d1 + d2) + (to - mid) / d2));
                const m1 = toward(p0[axis], p1[axis], p2[axis], a, b), m2 = toward(p1[axis], p2[axis], p3[axis], b, c);
                return p1[axis] + t * (m1 + t * (3 * start - 2 * m1 - m2 + t * (m1 + m2 - 2 * start)));
            });
        });
    });
}
