/**
 * Relaxer — Relaja un nudo sin atravesar nunca la cuerda.
 *
 * Fuerzas sobre cada vértice, con el lado como unidad de longitud:
 *   - resorte entre vecinos, hacia largo 1;
 *   - rigidez: hacia el punto medio de sus vecinos;
 *   - repulsión entre vértices no vecinos: abre el nudo y separa las hebras (ver Repulsion);
 *   - contacto: dos lados no vecinos más cerca que el diámetro de la cuerda se empujan por sus
 *     puntos más próximos, como si tuviera cuerpo;
 *   - tirón opcional de un vértice hacia un punto (arrastre con el puntero);
 *   - agitación opcional: un empujón al azar en cada vértice, distinto en cada paso.
 *   - gravedad opcional.
 * La cuerda se dobla, pero casi no se estira, y no pasa del piso ni de las paredes: son topes sobre el movimiento, no
 * fuerzas.
 * Los vértices fijos no se mueven, sea cual sea la fuerza.
 * Se integra con inercia, que acorta la relajación varias veces.
 *
 * ─── Por qué no puede romper el nudo ───────────────────────────────────
 * Entre dos lados no vecinos a distancia d cabe una franja de ancho d, perpendicular al segmento
 * más corto que los une, con un lado a cada costado. Si ningún vértice avanza hacia el otro lado
 * más que SAFETY · d, con SAFETY < ½, la franja no llega a cerrarse y los lados no se tocan: la
 * deformación de un paso al siguiente es una isotopía, sin importar qué tan grandes sean las
 * fuerzas. Las distancias se calculan exactas en cada paso.
 *
 * Solo se limita el acercamiento. Limitar el movimiento en toda dirección también es seguro, pero
 * traba: dos hebras que se tocan no podrían ni separarse ni deslizarse.
 *
 * Hay dos topes con esa forma. El de `diameter` le da cuerpo a la cuerda: corrige la dirección del
 * movimiento para que las hebras se apoyen sin atravesarse a la vista. Como un vértice puede
 * tener varios a la vez, se cumple de forma aproximada. El de MIN_CLEARANCE es el que garantiza
 * el nudo: se aplica al final y es exacto, porque achica el movimiento entero.
 */

import {rotateVectors} from '../geometry/rotation.js';
import {segmentDistance} from '../geometry/segments.js';
import {Wave} from './wave.js';

/** Fracción de la distancia que puede recorrer cada lado: ½ sería el límite exacto. */
const SAFETY = 0.45;

/** Distancia entre lados, en largos de lado, que nunca se reduce más: margen para el redondeo. */
const MIN_CLEARANCE = 1e-4;

/** Distancia a la que se apoyan dos hebras de una cuerda fina. Más cerca, un lado ya no alcanza a doblarse. */
const CLEARANCE = 0.74;
/** Aire que queda entre dos hebras apoyadas. */
const AIR = 0.02;

/**
 * Una cuerda gruesa engorda de a poco, lo que da GROWTH por paso, y solo mientras las hebras se hagan lugar: sin
 * estirarse, y a menos de GROWTH_SLACK de apoyarse, que es para la fina; ver _fit(). Exigirle todo el grosor de golpe a
 * un enlace apretado la arruga.
 */
const GROWTH = 0.02, GROWTH_SLACK = 0.02;
/** Lo que cede de más cuando no entra: justo en el límite, quedaría temblando. */
const ROOM = 0.1;
/**
 * Largo del lado más largo, que en una cuerda holgada no pasa de 1,03. Con menos de SLACK_EDGE puede engordar. Con más
 * de TIGHT_EDGE no le alcanza el largo para ese grosor, y cede: si no, se sigue estirando hasta arrugarse en puntas.
 * Con más de STRAINED_EDGE, y ya fina o en la mano, la que la estira es la repulsión o la mano, y ceden ellas.
 */
const SLACK_EDGE = 1.04, TIGHT_EDGE = 1.06, STRAINED_EDGE = 1.1;
/**
 * Una cuerda gruesa en la mano no cede su grosor, salvo donde un lado pasa de BURST_EDGE: en una curva muy cerrada, los
 * empujes entre sus tramos estiran los lados, y los lados largos se empujan más. Si no cede enseguida, BURST_GROWTH por
 * paso, salen picas. Cede solo ese lado y los BURST_SPREAD de cada costado: el resto de la cuerda conserva su lugar.
 */
const BURST_EDGE = 1.2, BURST_GROWTH = 0.06, BURST_SPREAD = 4;
/** Pasos que tienen que pasar sin tocar la cuerda para que recuerde que un grosor no entra: un tirón pasa enseguida. */
const STEADY_STEPS = 300;
/** Lo que se aflojan la repulsión y la mano en cada paso, y lo que se recupera después. */
const EASING = 0.98, RECOVERY = 1.001;
/**
 * Lo menos que queda de cada una. Con la repulsión en LEAST_SHAPE, si la cuerda sigue estirada es que su grosor no
 * entra, y recién entonces cede él. La mano no baja de LEAST_PULL: con menos, la cuerda no respondería.
 */
const LEAST_SHAPE = 0.05, LEAST_PULL = 0.1;

/** Vueltas para acomodar el movimiento de un vértice a todos sus apoyos. */
const PROJECTION_PASSES = 6;

/**
 * Cuánto antes de apoyarse empiezan a empujarse dos hebras, y con cuánta fuerza si la cuerda es fina. Una gruesa toca a
 * más lados a la vez, y los empujes se suman: cada uno es más débil, en proporción, o la cuerda rebotaría a sacudidas.
 */
const CONTACT_MARGIN = 0.06;
const CONTACT_STRENGTH = 0.5;

/** Movimiento máximo por paso, en lados: acota la inercia aun lejos de otras hebras. */
const MAX_STEP = 0.4;

/** Largo máximo de un lado: la cuerda se dobla, pero no se estira. Es apenas más de 1 para no trabarse. */
const MAX_EDGE = 1.01;
/** Idas y vueltas por la cuerda, en cada una de las vueltas anteriores, para repartir lo que sobra de largo. */
const LENGTH_SWEEPS = 2;

/**
 * Los pares de lados cercanos se buscan con este margen de más, en lados, y la lista sirve hasta que algún vértice se
 * mueve un cuarto: cada punta puede acercar los dos medios, y alargar los dos lados.
 */
const LIST_MARGIN = 1;

/** Para no saltear un lado de más por el redondeo, en lados. */
const SKIP_MARGIN = 1e-6;

/** A más que esto de apoyarse, ningún tope manda. */
const GUARD_RANGE = MAX_STEP / SAFETY;

/**
 * Caída de la repulsión con la distancia. Medido con el catálogo (6000 pasos):
 *   NEAR, 1/d⁴: todos llegan a una forma compacta y estable.
 *   FAR, 1/d³: alcanza más lejos y desenreda el círculo disfrazado, que con NEAR tarda mucho más
 *   (unos 17 000 pasos hasta quedar sin cruces); a cambio tiende a apretar los nudos de verdad en una parte chica de la
 *   cuerda.
 *   EVEN: dentro de cada cuerda es la de NEAR. Entre cuerdas distintas empuja solo hasta cierto alcance, como una
 *   funda blanda, y las deja a distancias parecidas. El alcance se busca solo: ver _fitReach(). Con una sola cuerda es
 *   igual a NEAR.
 * @enum {string}
 */
export const Repulsion = Object.freeze({NEAR: 'near', FAR: 'far', EVEN: 'even'});

/** Intensidad de cada una: con estas, el nudo ya relajado mide parecido. */
const REPULSION_STRENGTH = Object.freeze({[Repulsion.NEAR]: 0.2, [Repulsion.FAR]: 0.15, [Repulsion.EVEN]: 0.2});

/** La fuerza entre dos cuerdas pegadas, con EVEN, en veces la de adentro de cada una. Baja pareja hasta el alcance. */
const EVEN_RATIO = 0.15;
/**
 * El alcance busca quedar OVERLAP lados más allá de lo más cerca que están dos cuerdas, con esa tolerancia: si ellas se
 * separan, crece, y si no pueden, cede. Lo que cambia por paso, y hasta dónde llega si nada lo frena, en lados.
 */
const OVERLAP = 1, OVERLAP_TOLERANCE = 0.1, REACH_RATE = 0.02, MAX_REACH = 12;

const SPRING = 0.4;
const BENDING = 0.05;
/** La parte de su movimiento que un vértice conserva de un paso al otro, si no se pide otra. */
export const DEFAULT_INERTIA = 0.9;

/** Vecinos sobre la curva que no se repelen: los separa el resorte. */
const REPULSION_GAP = 2;

/**
 * En una cuerda de GROUPED_FROM vértices o más, la repulsión entre partes lejanas se calcula de a grupos de GROUP
 * vértices seguidos, como si estuvieran todos en su centro. Dos grupos están lejos si sus centros distan más de
 * FAR_RATIO veces lo que ocupan.
 */
const GROUPED_FROM = 400, GROUP = 4, FAR_RATIO = 2.5;

/** Fuerza máxima de repulsión de un par: cerca de 0 crece sin límite. */
const MAX_REPULSION = 0.5;

/** El tirón se reparte en campana entre los vértices cercanos, para no sacar una punta. */
const PULL_SPREAD = 4;
const PULL_STRENGTH = 0.12;
const MAX_PULL = 0.5;

/** Roce con el piso: lo que frena de costado, por cada unidad que se apoya. Sin él, no termina de quedarse quieta. */
const FRICTION = 1;
/** Más cerca del piso que esto, en lados, está apoyado: es el margen del redondeo. */
const TOUCHING = 1e-9;

/**
 * @typedef {Object} Pull
 * @property {number} vertex
 * @property {number[]} target — xyz
 */

/**
 * Unos vértices seguidos de una misma curva.
 * @typedef {Object} Group
 * @property {number} start — el primero
 * @property {number} end — el que sigue al último
 * @property {number} size — cuántos son
 * @property {number} x — su centro
 * @property {number} y — ídem
 * @property {number} z — ídem
 * @property {number} reach — del centro al más lejano
 * @property {number} fx — la fuerza de los grupos lejanos
 * @property {number} fy — ídem
 * @property {number} fz — ídem
 */

export class Relaxer {
    /** @param {import('../knots/knot.js').Knot} knot — se modifica en el lugar */
    constructor(knot) {
        this.knot = knot;
        /** @type {string|null} — Repulsion; null: solo el contacto separa las hebras */
        this.repulsion = Repulsion.NEAR;
        /** Cuántas veces la repulsión de siempre. */
        this.repulsionStrength = 1;
        /** 0: se frena enseguida; cerca de 1, rebota. */
        this.inertia = DEFAULT_INERTIA;
        /** El mayor empujón al azar por eje y por paso; 0: no se agita. */
        this.shake = 0;
        /** Ondas que viajan por la cuerda; null: ninguna. @type {import('./wave.js').WaveShape|null} */
        this.wave = null;
        /** Lo que empuja hacia abajo a cada vértice en cada paso. */
        this.gravity = 0;
        /** Altura del piso, en el eje y; null: no hay. @type {number|null} */
        this.floor = null;
        /** Las paredes están a esta distancia del origen, en los tres ejes: la cuerda no las pasa. */
        this.bounds = Infinity;
        /** Largo máximo de un lado; Infinity: la cuerda es elástica. */
        this.maxEdge = MAX_EDGE;
        /** Para poder repetir una prueba. @type {() => number} — de 0 a 1 */
        this.random = Math.random;
        /** @type {Pull|null} */
        this.pull = null;
        /** Vértices que no se mueven, salvo el del tirón. @type {Set<number>} */
        this.pinned = new Set();
        /** Movimiento del vértice que más se movió en el último paso. */
        this.lastMovement = Infinity;
        /** Distancia mínima entre lados no vecinos antes del último paso, hasta GUARD_RANGE + el apoyo. */
        this.clearance = Infinity;
        /** Si en el último paso la cuerda engordó: todavía no terminó de acomodarse. */
        this.growing = false;
        /** A cuánta distancia se apoyan hoy las hebras, y a cuánta se apoyarían con todo el grosor que entra. */
        this._rest = CLEARANCE;
        this._fullRest = CLEARANCE;
        /**
         * La parte de la repulsión, y la del tirón, que la cuerda aguanta sin estirarse, 0..1. Van aparte: lo que
         * estiró una mano no debilita la forma, ni el tirón siguiente.
         */
        this._bearable = 1;
        this._bearablePull = 1;
        /** Pasos desde la última vez que algo la movió. */
        this._untouched = 0;
        this.diameter = 0;
        /** Hasta dónde se empujan dos cuerdas distintas, con Repulsion.EVEN; 0: todavía no se midió. */
        this._reach = 0;

        const n = knot.vertexCount;
        this._force = new Float64Array(3 * n);
        this._velocity = new Float64Array(3 * n);
        /** Topes de acercamiento de este paso: ver _addLimit. */
        this._limits = [];
        this._limitCount = 0;
        this._waves = new Wave(knot);
        this._middle = new Float64Array(3 * n);
        this._halfLength = new Float64Array(n);
        this._contact = new Float64Array(5);
        /** Los dos lados de cada par cercano, en orden; ver _listPairs(). */
        this._pairs = new Int32Array(8 * n);
        this._pairCount = 0;
        /** Dónde estaba cada vértice al hacer la lista, y hasta qué distancia alcanzaba. */
        this._listedAt = new Float64Array(3 * n);
        this._listedRange = -Infinity;
        /** @type {Group[]|null} — solo en una cuerda larga */
        this._groups = null;
        this._scale = new Float64Array(n);
        /** Lo que cede de grosor cada lado, por haberse estirado: ver _yieldBursts(). */
        this._give = new Float64Array(n);
        /** 0 en los vértices fijos; 1 en los demás. */
        this._yields = new Float64Array(n);
        /** Lo que puede frenar el roce de cada vértice con el piso, en este paso. */
        this._grip = new Float64Array(n);
    }

    /**
     * Grosor de la cuerda, en lados: sus hebras se apoyan en lugar de meterse una en la otra. Llega a él de a poco, y
     * si no entra, se queda en lo que entra.
     */
    get diameter() {
        return this._diameter;
    }

    /** @param {number} value */
    set diameter(value) {
        if (value === this._diameter) return;
        this._diameter = value;
        this._fullRest = Math.max(CLEARANCE, value + AIR);
        this._setRest(Math.min(this._rest, this._fullRest));
    }

    /** @param {number} rest — a cuánta distancia se apoyan dos hebras */
    _setRest(rest) {
        this._rest = rest;
        /**
         * Hasta cuántos lados más allá, un tramo está cerca de otro solo por ser su continuación: la media vuelta
         * más cerrada que puede dar una cuerda de ese grosor. Entre dos lados que están a g hay g − 1: de ahí el 1. Sin
         * él, dos lados casi seguidos se apoyarían más lejos de lo que mide el que los une, y la cuerda sería rígida.
         */
        this._bend = Math.floor(Math.PI / 2 * this._rest) + 1;
    }

    /** Olvida la inercia: el próximo paso arranca en reposo. También vuelve a probar si entra todo el grosor. */
    rest() {
        this._velocity.fill(0);
        this.lastMovement = Infinity;
        this._fullRest = Math.max(CLEARANCE, this._diameter + AIR);
        this._untouched = 0;
    }

    /**
     * Lo que se fue acumulando y no está en las posiciones. Con eso, y las mismas opciones, los pasos que siguen salen
     * iguales. Se puede guardar en un archivo.
     */
    save() {
        return {
            velocity: [...this._velocity], diameter: this._diameter, rest: this._rest, fullRest: this._fullRest,
            bearable: this._bearable, bearablePull: this._bearablePull, untouched: this._untouched,
            give: [...this._give], wave: this._waves.save(), reach: this._reach,
        };
    }

    /** @param {ReturnType<Relaxer['save']>} saved — de una cuerda con los mismos vértices */
    restore({velocity, diameter, rest, fullRest, bearable, bearablePull, untouched, give, wave, reach = 0}) {
        this._velocity.set(velocity);
        this._diameter = diameter;
        this._setRest(rest);
        this._fullRest = fullRest;
        this._bearable = bearable;
        this._bearablePull = bearablePull;
        this._untouched = untouched;
        this._give.set(give);
        this._waves.restore(wave);
        this._reach = reach;
    }

    /**
     * Cuánto se esfuerza la cuerda, para saber qué pasa cuando algo se ve mal.
     * @returns {{clearance: number, movement: number, rest: number, shapeStrength: number, pullStrength: number}}
     *   `rest`: a cuánto se apoyan las hebras, donde menos; las fuerzas, la parte que queda de la repulsión y del
     *   tirón, 0..1
     */
    get effort() {
        const rest = Math.max(CLEARANCE, this._rest - this._give.reduce((most, v) => Math.max(most, v), 0));
        return {
            clearance: this.clearance, movement: this.lastMovement, rest, shapeStrength: this._bearable,
            pullStrength: this._bearablePull,
        };
    }

    /**
     * Gira el nudo sin interrumpir la relajación: la inercia gira con él.
     * @param {number[]} axis — unitario
     * @param {number} angle — radianes
     */
    rotate(axis, angle) {
        this.knot.rotate(axis, angle);
        rotateVectors(this._velocity, axis, angle);
        rotateVectors(this._listedAt, axis, angle);
    }

    step() {
        this._force.fill(0);
        this._addElasticity();
        if (this.repulsion) {
            const strength = this._bearable * this.repulsionStrength * REPULSION_STRENGTH[this.repulsion];
            if (this.repulsion === Repulsion.EVEN) this._addEvenRepulsion(strength);
            else this._addRepulsion(strength, this.repulsion === Repulsion.NEAR);
        }
        if (this.shake > 0) this._addShake();
        if (this.wave) this._waves.push(this._force, this.wave, {inertia: this.inertia, stiffness: BENDING});
        if (this.gravity > 0) this._addGravity();
        if (this.pull) this._addPull(this.pull);
        this._guard();
        this._move();
    }

    // ─── Fuerzas ──────────────────────────────────────────────────────────

    _addElasticity() {
        const {positions: p, vertexCount: n, next, previous} = this.knot;
        const f = this._force;
        for (let i = 0; i < n; i++) {
            const a = 3 * i, b = 3 * next[i], z = 3 * previous[i];
            const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
            const length = Math.hypot(dx, dy, dz);
            const k = length > 0 ? SPRING * (length - 1) / length : 0;
            f[a] += k * dx;
            f[a + 1] += k * dy;
            f[a + 2] += k * dz;
            f[b] -= k * dx;
            f[b + 1] -= k * dy;
            f[b + 2] -= k * dz;
            // Flexión: el vértice va hacia el medio de sus vecinos y ellos compensan
            for (let c = 0; c < 3; c++) {
                const bend = BENDING * (p[z + c] - 2 * p[a + c] + p[b + c]);
                f[a + c] += 2 * bend;
                f[b + c] -= bend;
                f[z + c] -= bend;
            }
        }
    }

    /**
     * Todos los vértices se rechazan, salvo los que están cerca sobre la misma curva.
     * @param {number} strength
     * @param {boolean} near — la fuerza cae como 1/d⁴; si no, como 1/d³
     */
    _addRepulsion(strength, near) {
        const {vertexCount: n} = this.knot;
        if (n >= GROUPED_FROM) this._addGroupedRepulsion(strength, near);
        else for (let i = 0; i < n; i++) this._repel(i, i + 1, n, strength, near);
    }

    /**
     * La repulsión entre un vértice y un tramo de los que le siguen.
     * @param {number} i
     * @param {number} from — primer vértice del tramo, mayor que `i`
     * @param {number} to — el que sigue al último
     * @param {number} strength
     * @param {boolean} near — ver _addRepulsion
     */
    _repel(i, from, to, strength, near) {
        const {positions: p, components, componentOf} = this.knot;
        const f = this._force, {start, count} = components[componentOf[i]];
        const a = 3 * i;
        const x = p[a], y = p[a + 1], z = p[a + 2];
        let fx = 0, fy = 0, fz = 0;
        for (let j = from; j < to; j++) {
            // Misma curva: separación por el camino corto
            if (j < start + count) {
                const gap = j - i;
                if (gap <= REPULSION_GAP || count - gap <= REPULSION_GAP) continue;
            }
            const b = 3 * j;
            const dx = x - p[b], dy = y - p[b + 1], dz = z - p[b + 2];
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 === 0) continue;
            // Fuerza strength / d⁴ o / d³; k ya incluye la división por d de la dirección
            const d = Math.sqrt(d2);
            const k = Math.min(near ? strength / (d2 * d2) : strength / (d2 * d), MAX_REPULSION) / d;
            fx += k * dx;
            fy += k * dy;
            fz += k * dz;
            f[b] -= k * dx;
            f[b + 1] -= k * dy;
            f[b + 2] -= k * dz;
        }
        f[a] += fx;
        f[a + 1] += fy;
        f[a + 2] += fz;
    }

    /**
     * Lo mismo, con los grupos lejanos como un solo punto.
     * @param {number} strength
     * @param {boolean} near — ver _addRepulsion
     * @param {boolean} [isWithin] — solo entre partes de una misma cuerda
     */
    _addGroupedRepulsion(strength, near, isWithin = false) {
        const groups = this._groups ??= groupsOf(this.knot), longest = this._measureGroups(groups);
        const {componentOf} = this.knot;
        for (let g = 0; g < groups.length; g++) {
            const one = groups[g], {x, y, z, size} = one, own = one.reach + longest;
            // Los vecinos en la lista casi siempre están cerca los dos: se los recorre como un solo tramo
            let from = one.start, to = one.end;
            const repel = () => {
                for (let i = one.start; i < one.end; i++) this._repel(i, Math.max(from, i + 1), to, strength, near);
            };
            for (let h = g + 1; h < groups.length; h++) {
                const other = groups[h];
                // Los de una misma cuerda van seguidos
                if (isWithin && componentOf[other.start] !== componentOf[one.start]) break;
                const dx = x - other.x, dy = y - other.y, dz = z - other.z;
                const d2 = dx * dx + dy * dy + dz * dz, far = FAR_RATIO * (own + other.reach);
                if (d2 <= far * far) {
                    if (other.start !== to) {
                        repel();
                        from = other.start;
                    }
                    to = other.end;
                    continue;
                }
                const k = size * other.size * strength / (near ? d2 * d2 * Math.sqrt(d2) : d2 * d2);
                one.fx += k * dx;
                one.fy += k * dy;
                one.fz += k * dz;
                other.fx -= k * dx;
                other.fy -= k * dy;
                other.fz -= k * dz;
            }
            repel();
        }
        const f = this._force;
        for (const {start, end, size, fx, fy, fz} of groups) {
            for (let i = start; i < end; i++) {
                f[3 * i] += fx / size;
                f[3 * i + 1] += fy / size;
                f[3 * i + 2] += fz / size;
            }
        }
    }

    /**
     * Cada cuerda se rechaza a sí misma como con NEAR, y a las otras, solo hasta el alcance.
     * @param {number} strength
     */
    _addEvenRepulsion(strength) {
        const {positions: p, vertexCount: n, components, componentOf, next} = this.knot, f = this._force;
        const reach = this._reach, between = EVEN_RATIO * strength;
        const isLong = n >= GROUPED_FROM;
        if (isLong) this._addGroupedRepulsion(strength, true, true);
        let nearest = Infinity, longest = 0;
        for (let i = 0; i < n; i++) {
            const a = 3 * i, b = 3 * next[i];
            longest = Math.max(longest, Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]));
        }
        for (const {start, count} of components) {
            const end = start + count;
            for (let i = start; i < end; i++) {
                if (!isLong) this._repel(i, i + 1, end, strength, true);
                const a = 3 * i;
                for (let j = end; j < n; j++) {
                    const b = 3 * j, dx = p[a] - p[b], dy = p[a + 1] - p[b + 1], dz = p[a + 2] - p[b + 2];
                    const square = dx * dx + dy * dy + dz * dz;
                    if (square < nearest) nearest = square;
                    if (square === 0) continue;
                    const d = Math.sqrt(square);
                    if (d >= reach) {
                        // Los que siguen se acercan a lo sumo `longest` cada uno: se saltean los que no llegan al
                        // alcance ni pueden ser el más cercano, sin pasar a la otra cuerda
                        const spare = d - Math.max(reach, Math.sqrt(nearest));
                        const skipped = Math.floor(spare / longest - SKIP_MARGIN);
                        const other = components[componentOf[j]];
                        if (skipped > 0) j = Math.min(j + skipped, other.start + other.count - 1);
                        continue;
                    }
                    const k = between * (1 / d - 1 / reach);
                    f[a] += k * dx;
                    f[a + 1] += k * dy;
                    f[a + 2] += k * dz;
                    f[b] -= k * dx;
                    f[b + 1] -= k * dy;
                    f[b + 2] -= k * dz;
                }
            }
        }
        this._fitReach(Math.sqrt(nearest));
    }

    /**
     * Acerca el alcance al mayor que entra.
     * @param {number} nearest — distancia mínima entre dos cuerdas; Infinity si hay una sola
     */
    _fitReach(nearest) {
        const wanted = Math.min(MAX_REACH, nearest + OVERLAP), missing = wanted - this._reach;
        if (this._reach === 0) this._reach = wanted;
        else if (Math.abs(missing) > OVERLAP_TOLERANCE) this._reach += Math.sign(missing) * REACH_RATE;
    }

    /**
     * Pone al día el centro y el tamaño de cada grupo, sin fuerza todavía.
     * @param {Group[]} groups
     * @returns {number} el lado más largo de la cuerda
     */
    _measureGroups(groups) {
        const {positions: p, next} = this.knot;
        let longest = 0;
        for (const group of groups) {
            const {start, end, size} = group;
            let x = 0, y = 0, z = 0, reach = 0;
            for (let i = start; i < end; i++) {
                const a = 3 * i, b = 3 * next[i];
                x += p[a] / size;
                y += p[a + 1] / size;
                z += p[a + 2] / size;
                const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
                longest = Math.max(longest, dx * dx + dy * dy + dz * dz);
            }
            for (let a = 3 * start; a < 3 * end; a += 3) {
                const dx = p[a] - x, dy = p[a + 1] - y, dz = p[a + 2] - z;
                reach = Math.max(reach, dx * dx + dy * dy + dz * dz);
            }
            group.x = x;
            group.y = y;
            group.z = z;
            group.reach = Math.sqrt(reach);
            group.fx = group.fy = group.fz = 0;
        }
        return Math.sqrt(longest);
    }

    _addShake() {
        const f = this._force;
        for (let a = 0; a < f.length; a++) f[a] += this.shake * (2 * this.random() - 1);
    }

    _addGravity() {
        const f = this._force;
        for (let a = 1; a < f.length; a += 3) f[a] -= this.gravity;
    }

    /**
     * Tira de un vértice hacia su destino, y con menos fuerza de los que lo rodean.
     * @param {Pull} pull
     */
    _addPull({vertex, target}) {
        const {positions: p, components, componentOf} = this.knot;
        const {start, count} = components[componentOf[vertex]];
        const pull = target.map((v, c) => PULL_STRENGTH * (v - p[3 * vertex + c]));
        const size = Math.hypot(...pull);
        const scale = this._bearablePull * (size > MAX_PULL ? MAX_PULL / size : 1);
        const reach = Math.min(PULL_SPREAD, (count - 1) >> 1);
        for (let k = -reach; k <= reach; k++) {
            const i = start + (vertex - start + k + count) % count;
            const weight = scale * (1 - (k / (reach + 1)) ** 2) ** 2;
            for (let c = 0; c < 3; c++) this._force[3 * i + c] += weight * pull[c];
        }
    }

    // ─── Movimiento seguro ────────────────────────────────────────────────

    /**
     * Recorre los pares de lados no vecinos que están cerca: anota cuánto puede acercarse cada
     * vértice al otro lado, y suma las fuerzas de contacto.
     */
    _guard() {
        const {positions: p, vertexCount: n, next, components, componentOf} = this.knot;
        const {_middle: m, _halfLength: half, _contact: contact, _rest: thick, _bend: bend} = this;
        const range = GUARD_RANGE + thick;
        this._limitCount = 0;
        for (let i = 0; i < n; i++) {
            const a = 3 * i, b = 3 * next[i];
            for (let c = 0; c < 3; c++) m[a + c] = (p[a + c] + p[b + c]) / 2;
            half[i] = Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]) / 2;
        }
        const longest = 2 * half.reduce((most, v) => Math.max(most, v), 0);
        if (!this._isListed(range)) this._listPairs(range, longest);
        if (this.maxEdge < Infinity) this._yieldBursts();
        const pairs = this._pairs, give = this._give;
        let clearance = range, apart = Infinity;
        for (let k = 0; k < this._pairCount; k += 2) {
            const i = pairs[k], j = pairs[k + 1], i2 = next[i], j2 = next[j];
            // Con los puntos medios más lejos que esto, los lados no pueden estar en rango
            const dx = m[3 * i] - m[3 * j], dy = m[3 * i + 1] - m[3 * j + 1], dz = m[3 * i + 2] - m[3 * j + 2];
            const near = half[i] + range + half[j];
            if (dx * dx + dy * dy + dz * dz >= near * near) continue;
            const d = segmentDistance(p, i, i2, j, j2, contact), {start, count} = components[componentOf[i]];
            const isBend = j < start + count && (j - i <= bend || count - j + i <= bend);
            const rest = isBend ? CLEARANCE : Math.max(CLEARANCE, thick - Math.max(give[i], give[j]));
            if (d < rest + CONTACT_MARGIN && d > 0) this._addContact({i, i2, j, j2, d, rest});
            if (d < clearance) clearance = d;
            // Donde cedió no hay lugar para engordar, pero en el resto puede haberlo
            if (!isBend && rest === thick && d < apart) apart = d;
            if (d >= GUARD_RANGE + rest) continue;
            this._addLimit(i, d, rest, -1);
            this._addLimit(i2, d, rest, -1);
            this._addLimit(j, d, rest, 1);
            this._addLimit(j2, d, rest, 1);
        }
        this.clearance = clearance;
        if (this.maxEdge < Infinity) this._fit(apart, longest);
    }

    /**
     * Si la lista de pares todavía tiene a todos los que pueden estar en rango.
     * @param {number} range — distancia entre lados, hoy
     */
    _isListed(range) {
        const {positions: p} = this.knot, at = this._listedAt;
        const free = (LIST_MARGIN + this._listedRange - range) / 4;
        if (free <= 0) return false;
        for (let a = 0; a < p.length; a += 3) {
            const dx = p[a] - at[a], dy = p[a + 1] - at[a + 1], dz = p[a + 2] - at[a + 2];
            if (!(dx * dx + dy * dy + dz * dz < free * free)) return false;
        }
        return true;
    }

    /**
     * Busca los pares de lados no vecinos que están en rango, o a LIST_MARGIN de estarlo.
     * @param {number} range — distancia entre lados
     * @param {number} longest — el lado más largo
     */
    _listPairs(range, longest) {
        const {positions, vertexCount: n, next, components, componentOf} = this.knot;
        const {_middle: m, _halfLength: half} = this;
        let count = 0;
        for (let i = 0; i < n; i++) {
            const x = m[3 * i], y = m[3 * i + 1], z = m[3 * i + 2], reach = half[i] + range + LIST_MARGIN;
            for (let j = i + 1; j < n; j++) {
                const dx = x - m[3 * j], dy = y - m[3 * j + 1], dz = z - m[3 * j + 2];
                const near = reach + half[j], square = dx * dx + dy * dy + dz * dz;
                if (square >= near * near) {
                    // De un lado al siguiente, el medio avanza a lo sumo `longest`: los que no llegan a acercarse se
                    // saltean, sin pasar a la otra curva
                    const skipped = Math.floor((Math.sqrt(square) - reach - longest / 2) / longest - SKIP_MARGIN);
                    if (skipped > 0) {
                        const {start: first, count: length} = components[componentOf[j]];
                        j = Math.min(j + skipped, first + length - 1);
                    }
                    continue;
                }
                if (j === next[i] || next[j] === i) continue;
                if (count === this._pairs.length) {
                    const larger = new Int32Array(2 * count);
                    larger.set(this._pairs);
                    this._pairs = larger;
                }
                this._pairs[count++] = i;
                this._pairs[count++] = j;
            }
        }
        this._pairCount = count;
        this._listedAt.set(positions);
        this._listedRange = range;
    }

    /** Cede grosor donde un lado se estiró de más, y lo recupera de a poco donde no. */
    _yieldBursts() {
        const {_give: give, _halfLength: half, _rest: thick} = this, {vertexCount: n, next, previous} = this.knot;
        for (let i = 0; i < n; i++) give[i] = Math.max(0, give[i] - GROWTH);
        if (thick === CLEARANCE) return;
        const most = thick - CLEARANCE, growth = BURST_GROWTH + GROWTH;
        for (let i = 0; i < n; i++) {
            if (2 * half[i] <= BURST_EDGE) continue;
            // Parejo en todo el tramo: un escalón al lado del que cede lo volvería a estirar
            const wanted = Math.min(most, give[i] + growth);
            for (let k = 0, a = i, b = i; k <= BURST_SPREAD; k++, a = previous[a], b = next[b]) {
                give[a] = Math.max(give[a], wanted);
                give[b] = Math.max(give[b], wanted);
            }
        }
    }

    /**
     * Acerca el grosor y la repulsión a lo pedido, o los achica si la cuerda no los aguanta.
     * @param {number} apart — distancia mínima entre dos lados que no son de la misma vuelta
     * @param {number} longest — el lado más largo
     */
    _fit(apart, longest) {
        const isThick = this._rest > CLEARANCE;
        // Cuanto más gruesa, más débil es cada empuje, y apoyadas con la misma presión sus hebras quedan más cerca
        const slack = GROWTH_SLACK * this._rest / CLEARANCE;
        this.growing = false;
        this._untouched = this.pull ? 0 : this._untouched + 1;
        // Con la cuerda en la mano, la que la estira es la mano, y cede ella: si cediera el grosor, las hebras se
        // meterían una en la otra
        const isEased = this._bearable <= LEAST_SHAPE;
        if (isThick && !this.pull && (longest > TIGHT_EDGE && isEased || this._rest > this._fullRest)) {
            this._setRest(Math.max(CLEARANCE, this._rest - GROWTH));
            // Lo recuerda: si no, engordaría y cedería sin parar. Pero una onda o una sacudida la estiran solo un rato
            const steady = !this.wave && this.shake === 0 && this._untouched > STEADY_STEPS;
            if (steady && longest > TIGHT_EDGE) this._fullRest = Math.max(CLEARANCE, this._rest - ROOM);
        } else if (this._rest < this._fullRest && apart >= this._rest - slack && longest < SLACK_EDGE) {
            this._setRest(Math.min(this._fullRest, this._rest + GROWTH));
            this.growing = true;
        }
        const isStrained = longest > STRAINED_EDGE, recovers = longest < SLACK_EDGE;
        if (!this.pull) this._bearablePull = 1;
        else if (isStrained) this._bearablePull = Math.max(LEAST_PULL, this._bearablePull * EASING);
        else if (recovers) this._bearablePull = Math.min(1, this._bearablePull * RECOVERY);
        // Tensa la cuerda, la repulsión aprieta el nudo y no deja lugar para el grosor. Si falta, cede hasta que entre
        const lacks = this._rest < this._fullRest, wide = this._fullRest > CLEARANCE;
        const isTense = wide ? longest > (lacks ? SLACK_EDGE : TIGHT_EDGE) : isStrained;
        const isHeld = this.pull !== null && this._bearablePull > LEAST_PULL;
        if (isTense && !isHeld) this._bearable = Math.max(wide ? LEAST_SHAPE : 0, this._bearable * EASING);
        else if (recovers && !lacks) this._bearable = Math.min(1, this._bearable * RECOVERY);
    }

    /**
     * Separa dos lados por sus puntos más cercanos (en `_contact`), repartido entre sus puntas.
     * @param {Object} pair
     * @param {number} pair.i — primer vértice de un lado
     * @param {number} pair.i2 — el otro vértice de ese lado
     * @param {number} pair.j — primer vértice del otro lado
     * @param {number} pair.j2 — su otro vértice
     * @param {number} pair.d — distancia entre los dos
     * @param {number} pair.rest — a cuánta se apoyan
     */
    _addContact({i, i2, j, j2, d, rest}) {
        const f = this._force, [s, t] = this._contact, strength = CONTACT_STRENGTH * CLEARANCE / this._rest;
        for (let c = 0; c < 3; c++) {
            const push = strength * (rest + CONTACT_MARGIN - d) / d * this._contact[2 + c];
            f[3 * i + c] += (1 - s) * push;
            f[3 * i2 + c] += s * push;
            f[3 * j + c] -= (1 - t) * push;
            f[3 * j2 + c] -= t * push;
        }
    }

    /**
     * Tope para un vértice de un lado del par en `_contact`; `sign` orienta la normal hacia el otro.
     * @param {number} vertex
     * @param {number} d — distancia entre los dos lados
     * @param {number} rest — a cuánta se apoyan
     * @param {1|-1} sign
     */
    _addLimit(vertex, d, rest, sign) {
        // Los objetos se reusan de un paso al otro: son cientos por paso
        const limit = this._limits[this._limitCount++] ??= {at: 0, x: 0, y: 0, z: 0, rest: 0, safe: 0};
        limit.at = 3 * vertex;
        limit.x = d > 0 ? sign * this._contact[2] / d : 0;
        limit.y = d > 0 ? sign * this._contact[3] / d : 0;
        limit.z = d > 0 ? sign * this._contact[4] / d : 0;
        limit.rest = SAFETY * Math.max(0, d - rest);
        limit.safe = SAFETY * Math.max(0, d - MIN_CLEARANCE);
    }

    _move() {
        const {positions: p, vertexCount: n} = this.knot;
        const {_force: f, _velocity: v, _limits: limits, _limitCount: limitCount, _scale: scale, inertia} = this;
        for (let a = 0; a < 3 * n; a += 3) {
            const vx = inertia * v[a] + f[a], vy = inertia * v[a + 1] + f[a + 1], vz = inertia * v[a + 2] + f[a + 2];
            const size = Math.hypot(vx, vy, vz), k = size > MAX_STEP ? MAX_STEP / size : 1;
            v[a] = k * vx;
            v[a + 1] = k * vy;
            v[a + 2] = k * vz;
        }
        this._stopPinned();
        this._grip.fill(0);
        for (let pass = 0; pass < PROJECTION_PASSES; pass++) {
            this._holdLength();
            for (let k = 0; k < limitCount; k++) {
                const {at, x, y, z, rest} = limits[k];
                const excess = v[at] * x + v[at + 1] * y + v[at + 2] * z - rest;
                if (excess <= 0) continue;
                v[at] -= excess * x;
                v[at + 1] -= excess * y;
                v[at + 2] -= excess * z;
            }
            this._keepInside(this.bounds - this._diameter / 2);
            if (this.floor !== null) this._standOn(this.floor + this._diameter / 2);
        }
        // Quedarse quieto cumple cualquier tope: fijar un vértice no puede romper el nudo
        this._stopPinned();
        // Sostener el largo, o volver adentro, puede alargar un movimiento, y _guard() cuenta con MAX_STEP
        for (let i = 0; i < n; i++) {
            const size = Math.hypot(v[3 * i], v[3 * i + 1], v[3 * i + 2]);
            scale[i] = size > MAX_STEP ? MAX_STEP / size : 1;
        }
        for (let k = 0; k < limitCount; k++) {
            const {at, x, y, z, safe} = limits[k];
            const approach = v[at] * x + v[at + 1] * y + v[at + 2] * z;
            if (approach > safe) scale[at / 3] = Math.min(scale[at / 3], safe / approach);
        }
        let max = 0;
        for (let i = 0; i < n; i++) {
            // La velocidad es lo que de verdad se movió: un vértice frenado no acumula impulso
            for (let a = 3 * i; a < 3 * i + 3; a++) p[a] += v[a] *= scale[i];
            max = Math.max(max, Math.hypot(v[3 * i], v[3 * i + 1], v[3 * i + 2]));
        }
        this.lastMovement = max;
    }

    _stopPinned() {
        this._yields.fill(1);
        for (const i of this.pinned) {
            if (i === this.pull?.vertex) continue;
            this._yields[i] = 0;
            this._velocity.fill(0, 3 * i, 3 * i + 3);
        }
    }

    /**
     * Corrige el movimiento para que ningún lado termine más largo que `maxEdge`. Va y vuelve por la cuerda: así un
     * tirón llega lejos en un solo paso.
     */
    _holdLength() {
        if (this.maxEdge === Infinity) return;
        for (let sweep = 0; sweep < LENGTH_SWEEPS; sweep++) {
            this._sweepLength(0, 1);
            this._sweepLength(this.knot.vertexCount - 1, -1);
        }
    }

    /**
     * Una pasada por todos los lados. Es lo que más se repite en un paso: por eso no llama a otra función por lado.
     * @param {number} first — vértice por el que empieza
     * @param {1|-1} step
     */
    _sweepLength(first, step) {
        const {positions: p, vertexCount: n, next} = this.knot, {_velocity: v, _yields: yields, maxEdge} = this;
        const most = maxEdge * maxEdge;
        for (let i = first; i >= 0 && i < n; i += step) {
            const j = next[i], a = 3 * i, b = 3 * j;
            const dx = p[b] + v[b] - p[a] - v[a], dy = p[b + 1] + v[b + 1] - p[a + 1] - v[a + 1];
            const dz = p[b + 2] + v[b + 2] - p[a + 2] - v[a + 2], square = dx * dx + dy * dy + dz * dz;
            if (square <= most) continue;
            // Un vértice fijo no cede: lo pone todo el otro
            const wa = yields[i], wb = yields[j];
            if (wa + wb === 0) continue;
            const k = (1 - maxEdge / Math.sqrt(square)) / (wa + wb);
            v[a] += wa * k * dx;
            v[a + 1] += wa * k * dy;
            v[a + 2] += wa * k * dz;
            v[b] -= wb * k * dx;
            v[b + 1] -= wb * k * dy;
            v[b + 2] -= wb * k * dz;
        }
    }

    /**
     * Quita del movimiento lo que pasaría de una pared.
     * @param {number} reach — hasta dónde llega el eje de la cuerda
     */
    _keepInside(reach) {
        const {positions: p} = this.knot, v = this._velocity;
        if (reach === Infinity) return;
        for (let a = 0; a < p.length; a++) v[a] = Math.max(-reach - p[a], Math.min(reach - p[a], v[a]));
    }

    /**
     * Quita del movimiento lo que pasaría del piso y, de costado, lo que frena el roce, según cuánto se apoya.
     * Lo que ya está más abajo sube derecho.
     * @param {number} ground — hasta dónde baja el eje de la cuerda
     */
    _standOn(ground) {
        const {positions: p} = this.knot, v = this._velocity;
        for (let a = 1; a < p.length; a += 3) {
            const room = ground - p[a];
            if (v[a] > room + TOUCHING) continue;
            const slide = Math.hypot(v[a - 1], v[a + 1]), grip = FRICTION * Math.max(0, room - v[a]), i = (a - 1) / 3;
            this._grip[i] += grip;
            const kept = room > TOUCHING || slide <= this._grip[i] ? 0 : 1 - grip / slide;
            v[a - 1] *= kept;
            v[a + 1] *= kept;
            v[a] = room;
        }
    }
}

/**
 * Parte cada curva en grupos de vértices seguidos; el último puede tener menos.
 * @param {import('../knots/knot.js').Knot} knot
 * @returns {Group[]}
 */
function groupsOf({components}) {
    return components.flatMap(({start, count}) => Array.from({length: Math.ceil(count / GROUP)}, (_, g) => {
        const from = start + g * GROUP, end = Math.min(from + GROUP, start + count);
        return {start: from, end, size: end - from, x: 0, y: 0, z: 0, reach: 0, fx: 0, fy: 0, fz: 0};
    }));
}
