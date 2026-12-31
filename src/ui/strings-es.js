/** strings-es.js — Los textos que arma el código, en español. Los que explican qué recibe cada uno están acá. */

import {subscript} from '../core/knots/digits.js';
import {COLORS} from '../core/topology/coloring.js';
import {MINUS, plural, PRINTABLE_GAP, signed} from './string-parts.js';

/**
 * Tres colores: el valor es la cantidad de coloreos, contando los de uno solo.
 * @param {number} count
 */
const coloringsText = (count) => (count > COLORS ? `Sí, de ${count - COLORS} maneras` : 'No');

/** @param {number} n — con un decimal */
const tenths = (n) => n.toLocaleString('es', {minimumFractionDigits: 1, maximumFractionDigits: 1});
/** Con el signo menos de verdad, que se distingue del guion. @param {number} n @param {number} least — decimales */
const amount = (n, least) => n.toLocaleString('es', {
    minimumFractionDigits: least, maximumFractionDigits: 2, signDisplay: 'negative',
}).replace('-', MINUS);
/** @param {number} n */
const millimeters = (n) => `${n.toLocaleString('es', {maximumFractionDigits: 1})} mm`;

const NO_PROOF = 'Lo más probable es que sea ese, pero no es una prueba.';

export const SPANISH = Object.freeze({
    startError: 'No se pudo iniciar: hace falta un navegador con WebGL2.',
    knots: Object.freeze({
        trefoil: {name: 'Trébol', note: 'El nudo más simple: no se puede deshacer sin cortar la cuerda.'},
        figureEight: {name: 'Ocho', note: 'El único de cuatro cruces. Es igual a su imagen en el espejo.'},
        cinquefoil: {name: 'Cinquefoil', note: 'Da cinco vueltas alrededor de un toro, como el trébol da tres.'},
        threeTwist: {name: 'Tres torsiones', note: 'Una vuelta con tres torsiones, cerrada por un gancho.'},
        stevedore: {name: 'Estibador', note: 'El tope que usan los estibadores, con las puntas unidas.'},
        sixThree: {name: 'Seis tres', note: 'Seis cruces, y también igual a su imagen en el espejo.'},
        torus34: {name: 'Tórico (3, 4)', note: 'Tres vueltas en un sentido del toro y cuatro en el otro.'},
        hopf: {name: 'Enlace de Hopf', note: 'Dos anillos enganchados: el enlace más simple.'},
        whitehead: {name: 'Enlace de Whitehead', note: 'Número de enlace cero, pero los anillos no se sueltan.'},
        borromean: {name: 'Anillos borromeos', note: 'Los tres están unidos, aunque ningún par está enganchado.'},
        brunnianChain: {
            name: 'Cadena brunniana', note: 'Como una pulsera de gomitas: si se saca una cualquiera, se sueltan todas.',
        },
        tangledCircle: {
            name: 'Círculo enredado',
            note: 'Parece un nudo y no lo es. Con repulsión lejana se deshace solo.'
        },
        // Los dos compuestos más simples: core/knots/composite-knots.js
        'sum-3-1-3-1': {name: 'Nudo de la abuela', note: 'Dos tréboles iguales, atados uno a continuación del otro.'},
        'sum-3-1-3-1e': {name: 'Nudo llano', note: 'Un trébol y su imagen en el espejo, atados en la misma cuerda.'},
    }),
    /** Por valor de Phase (app/knot-modes.js). */
    phases: Object.freeze({
        relaxing: 'Relajando', settled: 'Acomodado', paused: 'En pausa', held: 'Frenado en un movimiento',
        searching: 'Buscando otro equilibrio',
        four: 'Girando en 4D, sin relajarse', untangling: 'Desatándose en 4D', untangled: 'Desatado en 4D',
        changing: 'Cambiando un cruce', loosening: 'Separándose',
    }),
    /** Por KeyMode (app/keyboard-controls.js): lo que se puede hacer con el teclado sobre el nudo. */
    keys: Object.freeze({
        choose: 'Flechas: girar la vista · Con Alt: girar el nudo · Con Mayúsculas: recorrer la cuerda · Enter: '
            + 'tomarla',
        pull: 'Flechas: tirar de la cuerda · Enter: soltarla',
        four: 'Flechas: girar la vista · Con Alt: girar el nudo · En 4D no se puede tirar de la cuerda',
        ride: 'Flechas: mirar alrededor · + y −: acercarse a la canica o alejarse · Esc: terminar el viaje',
    }),
    steps: (n) => `${n.toLocaleString('es')} pasos`,
    /**
     * Etiqueta de una pared. `uncolored`: se pidió colorearla y no se puede. `signSum`: suma de los signos,
     * null si no se muestran; con `linked`, solo de los cruces entre cuerdas distintas. `modulus`: el N de los números,
     * null si no se muestran; 1: solo sirve el mismo en todos los arcos; Infinity: es demasiado grande.
     * `broken`: en cuántos cruces no dan, mientras busca otro equilibrio; `gaveUp`: no llegó, y se puso uno calculado.
     */
    wall: ({axis, crossings, uncolored, signSum, linked, modulus, broken, gaveUp}) => [
        axis,
        plural(crossings, 'cruce', 'cruces'),
        ...(signSum === null ? [] : [`${linked ? 'entre cuerdas suman' : 'suman'} ${signed(signSum)}`]),
        ...(uncolored ? ['no se colorea'] : []),
        ...(modulus === null ? [] : [modulus === 1 ? 'solo con un mismo número'
            : Number.isFinite(modulus) ? `N = ${modulus}` : 'N demasiado grande']),
        ...(broken ? [`no da en ${broken}`] : []),
        ...(gaveUp ? ['no llegó solo'] : []),
    ].join(' · '),
    /** Movimiento de Reidemeister, con los cruces que suma o quita. */
    move: (type, change) => (change === 0 ? `R${type}` : `R${type} ${signed(change)}`),
    /**
     * Forma de la superficie de Seifert. `minimum`: el menor género posible según el polinomio; null si no dice nada.
     */
    surface: ({pieces, genus}, minimum) => {
        if (pieces > 1) return `Ahora: ${pieces} piezas separadas, con género ${genus} en total.`;
        if (genus === minimum) return `Ahora: género ${genus}, el menor posible.`;
        return `Ahora: género ${genus}.${minimum === null ? '' : ` Ninguna puede tener menos de ${minimum}.`}`;
    },
    /** Uno por par de cuerdas; un nudo no tiene. */
    /** `arcs`: ArcPresentation, o null si no es del nudo que se ve. */
    arcs: Object.freeze({
        count: (arcs) => (arcs ? plural(arcs.rows.length, 'arco', 'arcos') : '—'),
        label: (count) => `Presentación con ${count} arcos: una grilla de ${count} filas y ${count} columnas`,
    }),
    linking: (numbers) => (numbers.length ? numbers.map(signed).join(', ') : '—'),
    /** Cuenta todos los coloreos; los tres de un solo color existen siempre. */
    colorings: coloringsText,
    /** La ventana del polinomio paso a paso. Los cruces se nombran con letras y los arcos con números. */
    alexander: Object.freeze({
        arcs: (arcs, crossings) => (crossings === 0
            ? 'Visto así, no hay ningún cruce: el diagrama es un solo arco.'
            : `Visto así tiene ${plural(crossings, 'cruce', 'cruces')}. La hebra de abajo se corta en cada `
            + `uno, y quedan ${plural(arcs, 'arco', 'arcos')}: cada arco va de un corte al siguiente.`),
        unknowns: 'A cada arco se le asigna una incógnita: x₁, x₂… Cada cruce va a dar una ecuación entre los tres '
            + 'arcos que se tocan ahí.',
        manyCrossings: Object.freeze({
            from: 10,
            text: 'Son muchos cruces. Si dejás que el nudo se relaje y volvés a abrir esta ventana, van a ser menos.',
        }),
        /**
         * La ecuación de un cruce, por ArcRole: lo que une cada término con el anterior y lo que multiplica al arco.
         */
        equation: Object.freeze({
            over: {join: ' ', factor: '(1 − t) '}, right: {join: ' + ', factor: 't '},
            left: {join: ' − ', factor: ''}, end: ' = 0',
        }),
        emptyCell: '·',
        noCrossings: 'Sin cruces no hay ecuaciones.',
        unknown: (arc) => `x${subscript(arc)}`,
        rule: 'Parate sobre el arco de arriba, mirando hacia donde va su flecha. Ese arco lleva 1 − t, el que queda a '
            + 'la derecha lleva t, y el de la izquierda, −1.',
        repeated: 'Acá un mismo arco aparece dos veces: en la matriz, sus términos se suman.',
        matrix: 'Con una fila por cruce y una columna por arco, las ecuaciones forman una matriz.',
        struck: 'Cada fila suma cero, así que el determinante de la matriz entera es siempre 0 y no dice nada. Por eso '
            + 'se tachan una fila y una columna. Cualquiera sirve: acá, las últimas.',
        determinant: (size) => `El determinante de lo que queda, de ${size} × ${size}:`,
        emptyDeterminant: 'Al tachar una fila y una columna no queda nada. El determinante de una matriz vacía es 1:',
        factor: 'Elegir otra fila, otra columna u otro lado para mirar solo puede cambiarle el signo o multiplicarlo '
            + 'por una potencia de t. Sin eso, queda el polinomio de Alexander:',
        zero: 'El polinomio de Alexander es 0. Pasa, por ejemplo, cuando las cuerdas se pueden separar.',
        views: 'La misma cuenta desde los tres ejes. Cambian los cruces y el determinante; el polinomio, no.',
        viewColumns: Object.freeze(['Desde', 'Cruces', 'Determinante', 'Polinomio']),
        colors: (value) => `Con t = −1 el polinomio vale ${value}, sin contar el signo: es el dato «Determinante». Y `
            + 'cada ecuación pasa a decir que el doble del arco de arriba es la suma de los otros dos, que es la '
            + 'regla de los tres colores. Por eso un nudo se colorea justo cuando ese número es múltiplo de 3: '
            + `este ${value % COLORS ? 'no' : 'sí'}.`,
        limits: 'Si dos nudos tienen polinomios distintos, son distintos. Al revés no vale: hay nudos distintos con el '
            + 'mismo polinomio.',
    }),
    /** Por id de la casilla: su etiqueta sobre el dibujo (ui/active-layers.js). */
    layers: Object.freeze({
        marble: 'Canica', ride: 'De viaje', orientation: 'Orientación',
        'auto-rotate': 'Girando', wave: 'Ondas',
        'color-arcs': 'Tres colores', 'balanced-numbers': 'Números', signs: 'Signos',
        pinning: 'Fijar puntos', gravity: 'Gravedad',
        'change-crossings': 'Cambiar cruces',
        moves: 'Reidemeister', seifert: 'Superficie', four: 'Girar en 4D', untangle: 'Desatar en 4D',
    }),
    /** Los gráficos de los datos en vivo, por ShapeMeasure y TwistMeasure. `several`: hay más de una cuerda. */
    shape: Object.freeze({
        names: Object.freeze({
            crossings: 'Cruces promedio', turns: 'Curvatura total', writhe: 'Enroscamiento', twist: 'Torsión',
        }),
        amounts: Object.freeze({
            crossings: tenths, turns: (n) => `${tenths(n)} vueltas`,
            writhe: (n) => amount(n, 2), twist: (n) => amount(n, 2),
        }),
        sum: (sum, several) => `${several ? 'Entre todas las cuerdas, suman' : 'Suman'} ${amount(sum, 0)}. `
            + 'Eso no cambia al moverse.',
        floors: Object.freeze({
            crossings: (floor) => (!floor ? '' : `Nunca menos de ${floor}.`),
            turns: (floor, knotted) => (knotted ? `Siempre más de ${floor}.` : `Nunca menos de ${floor}.`),
        }),
        atStep: (step) => `Paso ${step.toLocaleString('es')}`,
        note: (first, floor) => `Empezó en ${first}. ${floor}`,
    }),
    /** La ventana para dibujar. */
    drawing: Object.freeze({
        name: 'Tu dibujo',
        empty: 'Dibujá la cuerda de un solo trazo: al soltar, se cierra sola. Cada trazo nuevo es otra cuerda.',
        rejected: (most) => `Ese trazo no se pudo agregar: suma más de ${most} cruces, o roza otra hebra sin cruzarla. `
            + 'Probá de nuevo.',
        tooShort: 'Es muy corto para una cuerda. Probá con uno más grande.',
        /** Con el teclado; `closable`: ya alcanzan para una cuerda. */
        marking: (count, closable) => `${plural(count, 'punto marcado', 'puntos marcados')}. `
            + (closable ? 'Enter otra vez en el mismo lugar cierra la cuerda.' : 'Todavía son pocos para cerrarla.'),
        tooClose: 'Hay hebras demasiado juntas para armarlo en 3D. Probá con un dibujo más abierto.',
        flip: (name) => `Cruce ${name}: cambiar cuál pasa por arriba`,
    }),
    /** Una trenza armada en la teoría, vista en 3D. */
    braid: Object.freeze({name: 'Tu trenza cerrada'}),
    /** La ventana de los nudos célticos (ui/celtic-dialog.js), y la grilla de la teoría. */
    celtic: Object.freeze({
        name: 'Tu nudo céltico',
        /** Por Layout: columnas y filas. */
        axes: Object.freeze({
            panel: [(n) => plural(n, 'columna', 'columnas'), (n) => plural(n, 'fila', 'filas')],
            wheel: [(n) => plural(n, 'sector', 'sectores'), (n) => plural(n, 'anillo', 'anillos')],
        }),
        /** `mark`: Mark (core/knots/celtic.js). */
        spot: (number, mark) => `Lugar ${number}: ${['cruce', 'muro parado', 'muro acostado'][mark]}`,
        summary: (ropes, crossings) => `${plural(ropes, 'cuerda', 'cuerdas')}, ${
            plural(crossings, 'cruce', 'cruces')}.`,
        tooClose: 'Hay hebras demasiado juntas para armarlo en 3D. Probá con otros muros.',
    }),
    /** Qué es cada pieza de un dibujo (ui/knot-text.js elige cuál corresponde). */
    identity: Object.freeze({
        unlinked: 'Sus polinomios son los de cuerdas sueltas: es probable que se puedan separar.',
        unknownLink: 'Es un enlace que no está en el catálogo.',
        unknownKnot: (crossings) => `No es ningún nudo de hasta ${crossings} cruces: necesita más.`,
        circle: 'No está anudado: es un círculo.',
        likelyCircle: 'Parece un círculo sin anudar.',
        /** Más de un nombre: es una suma. */
        names: (names) => names.join(' + ') + (names.length > 1 ? ', atados uno a continuación del otro' : ''),
        /** Entre dos nombres que podrían ser. */
        or: ', o ',
        oneOf: (names) => `Tiene los mismos polinomios que ${names}: con eso solo no se sabe cuál es.`,
        certain: (names) => `Es este: ${names}.`,
        likelyKnot: (names) => `Tiene los mismos polinomios que ${names}. ${NO_PROOF}`,
        likelyLink: (names) => `Tiene el mismo polinomio de Jones y número de enlace que ${names}. ${NO_PROOF}`,
        manyPieces: (count) => `Son ${count} piezas sueltas.`,
        pieces: (texts) => `Son ${texts.length} piezas sueltas. ${texts.map((text, k) => `${k + 1}: ${text}`)
            .join(' ')}`,
    }),
    waveRope: (number) => `Ondas por la cuerda ${number}`,
    /** Quitar una cuerda de un enlace. */
    removal: Object.freeze({
        button: (number) => `Quitar la cuerda ${number}`,
        refused: 'Lo que quedaría está demasiado enredado para saber qué es. Si todavía se está acomodando, esperá.',
    }),
    /** Un nudo con cruces cambiados, hebras unidas o cuerdas quitadas. `button`: por CrossingAction. */
    changed: Object.freeze({
        button: Object.freeze({
            pass: (wall) => `Cambiar este cruce, en la pared ${'xyz'[wall]}`,
            left: (wall) => `Unir las hebras de este cruce, doblando a la izquierda, en la pared ${'xyz'[wall]}`,
            right: (wall) => `Unir las hebras de este cruce, doblando a la derecha, en la pared ${'xyz'[wall]}`,
        }),
        refused: 'Acá no hay lugar para que pase la cuerda. Probá con otro cruce, o cuando se acomode.',
        notJoined: 'Acá no hay lugar para unir las hebras. Probá con otro cruce, o cuando se acomode.',
        circle: 'Círculo',
        other: (components) => (components > 1 ? 'Otro enlace' : 'Otro nudo'),
        loose: 'Cuerdas sueltas',
        circles: (total) => `Quedaron ${total} círculos, separados.`,
        note: (from, {count, joined, removed}) => [
            `Era «${from}»`, count && `con ${plural(count, 'cruce cambiado', 'cruces cambiados')}`,
            joined && `con las hebras unidas en ${plural(joined, 'cruce', 'cruces')}`,
            removed && `sin ${plural(removed, 'cuerda', 'cuerdas')}`,
        ].filter(Boolean).join(', ') + '.',
    }),
    /**
     * Las caras de la cinta.
     * @param {number} halfTurns
     * @param {boolean} crossed — dos cintas en cruz
     * @param {boolean} link — hay más de una cuerda
     */
    ribbon: (halfTurns, crossed, link) => {
        const count = Math.abs(halfTurns), odd = count % 2 === 1;
        const turns = count === 0 ? 'Sin medios giros' : count === 1 ? 'Un medio giro' : `${count} medios giros`;
        const side = count === 0 ? '' : halfTurns > 0 ? ' a la derecha' : ' a la izquierda';
        const each = crossed ? 'cada plano tiene ' : link ? 'cada cinta tiene ' : '';
        return `${turns}${side}: ${each}${odd
            ? 'una sola cara y un solo borde. Es una banda de Möbius.'
            : 'dos caras y dos bordes.'}`;
    },
    /** Por RopeShape: por dónde va la canica. */
    marbleHints: Object.freeze({
        tube: 'Va por adentro. Para verla desde afuera, bajá la opacidad.',
        beads: 'Pasa de una cuenta a otra, y las tapa.',
        ribbon: 'Rueda sin cruzar nunca el borde. Si la cinta tiene una sola cara, después de una vuelta pasa por el '
            + 'otro lado de su propia estela.',
    }),
    /**
     * Por dónde va la canica.
     * @param {number} lap — desde 0
     * @param {number} laps — las que da para volver al comienzo
     * @param {boolean} crossed — dos cintas en cruz
     */
    marble: (lap, laps, crossed) => {
        if (laps === 1) return 'Canica: con una vuelta está como al comienzo.';
        if (lap === 0) return `Canica: primera vuelta, ${crossed ? 'por un rincón' : 'de un lado'}.`;
        return `Canica: segunda vuelta, ${crossed ? 'por el rincón de enfrente' : 'del otro lado'}.`;
    },
    /** La ventana de diagnóstico, y lo que explica cada dato en el informe. */
    diagnostics: Object.freeze({
        about: 'Informe de nudario, para analizar una falla en el dibujo o en la relajación. Cada fila de «rows» es un '
            + 'cuadro, con los datos de «fields» en ese orden. Las distancias van en lados: un lado en reposo mide 1. '
            + 'Para repetir la falla con el código del proyecto: node tools/diagnose.mjs informe.json',
        /** Por FIELDS (app/diagnostics.js). */
        fields: Object.freeze({
            time: 'Milisegundos desde que se abrió la página', step: 'Paso', longest: 'Lado más largo',
            longestAt: 'Vértice del lado más largo', shortest: 'Lado más corto', sharp: 'Puntas',
            sharpest: 'Doblez más cerrado, en radianes', sharpestAt: 'Vértice del doblez más cerrado',
            clearance: 'Hebras más cercanas', movement: 'Movimiento por paso', rest: 'Distancia de apoyo',
            shapeStrength: 'Fuerza de la repulsión', pullStrength: 'Fuerza de la mano',
            vertex: 'Vértice en la mano', x: 'Hacia dónde tira la mano, en x', y: 'Ídem, en y', z: 'Ídem, en z',
            touchedAt: 'Paso en que se aplicó lo último que hizo la mano',
            frames: 'Cuadros de 1/60 s desde el anterior', simulationMs: 'Milisegundos en simular',
            wallsMs: 'Ídem, en armar las paredes',
            drawingMs: 'Ídem, en preparar el dibujo', restMs: 'Ídem, en lo demás',
        }),
        /** Por Happening (app/diagnostics.js) y Anomaly (core/dynamics/strain.js). */
        events: Object.freeze({
            knot: 'Otro nudo', grab: 'Se tomó la cuerda', release: 'Se soltó', setup: 'Cambió una opción',
            stretched: 'Un lado se estiró', spikes: 'Salieron puntas', squeezed: 'Quedó apretada',
            shaking: 'Se sacude sola', broken: 'Cambió el nudo', invalid: 'Posiciones inválidas',
        }),
        /** @param {string} text — el de lo que pasó @param {number} step @param {number|null} vertex */
        event: (text, step, vertex) => `Paso ${step}: ${text}${vertex === null ? '' : ` (vértice ${vertex})`}`,
        idle: 'En 4D no se mide.',
        copied: 'Resumen copiado.',
        notCopied: 'No se pudo copiar. Descargá el informe.',
        file: 'nudario-diagnostico',
    }),
    /** La prueba de rendimiento. Los resultados son los de SceneResult (app/benchmark.js), y el equipo, Device. */
    benchmark: Object.freeze({
        title: 'Prueba de rendimiento de nudario',
        about: 'Cada escena corre lo mismo en cualquier equipo. fps: cuadros por segundo. interval: milisegundos entre '
            + 'cuadros. parts: milisegundos por cuadro en simular (simulation), armar las paredes (walls), preparar el '
            + 'dibujo (drawing) y lo demás (rest); gpu es la espera a la placa de video, medida en cuadros aparte. '
            + 'busy: la suma, sin gpu. stepMs: milisegundos por paso de la relajación. speed: pasos dados sobre los '
            + 'que tocaban, 1 es la velocidad normal. gpuQuarter: gpu con un cuarto de los píxeles. limit: qué le '
            + 'quita fluidez. budget: milisegundos por cuadro para simular, 9 es lo normal. pace: por qué '
            + 'el nudo no va a su velocidad. refresh: cuadros por segundo de la pantalla. '
            + 'threaded: se simuló en otro hilo. clockMs: precisión del reloj.',
        length: (seconds) => `Tarda unos ${seconds} segundos.`,
        /** Por escena (SCENES). */
        scenes: Object.freeze({
            idle: 'Pantalla quieta', simple: 'Trébol con ondas', tube: 'Toro T(7,10), tubo sin paredes',
            walls: 'Toro T(7,10), tubo con paredes', ribbon: 'Toro T(7,10), cinta con paredes',
            simpleThread: 'Trébol con ondas, en otro hilo',
            tubeThread: 'Toro T(7,10), tubo sin paredes, en otro hilo',
            wallsThread: 'Toro T(7,10), tubo con paredes, en otro hilo',
            ribbonThread: 'Toro T(7,10), cinta con paredes, en otro hilo',
        }),
        /** Por Limit. */
        limits: Object.freeze({
            none: 'fluido', other: 'frena algo fuera de la app', simulation: 'frena la simulación',
            walls: 'frenan las paredes', drawing: 'frena preparar el dibujo', gpu: 'frena la placa de video',
            rest: 'frenan los datos y el resto de la página',
        }),
        /** Por Pace. */
        paces: Object.freeze({
            none: '', simulation: ', porque no entran más pasos', frames: ', porque hay pocos cuadros',
        }),
        result: ({
                     fps,
                     speed,
                     limit,
                     pace
                 }) => `${Math.round(fps)} cuadros por segundo: ${SPANISH.benchmark.limits[limit]}. `
            + `El nudo va al ${Math.round(100 * speed)} % de su velocidad${SPANISH.benchmark.paces[pace]}.`,
        parts: ({
                    parts: {simulation, walls, drawing, rest, gpu},
                    gpuQuarter,
                    stepMs
                }) => `ms por cuadro: simular ${simulation}, `
            + `paredes ${walls}, dibujo ${drawing}, resto ${rest}, placa ${gpu} (con un cuarto de los píxeles, `
            + `${gpuQuarter}); ${stepMs} por paso`,
        device: ({model, platform, userAgent, cores, memory, gpu, screen, pixelRatio, canvas}) => [
            model, platform ?? userAgent, cores && `${cores} hilos`,
            memory && `${memory} GB de memoria${memory < 8 ? '' : ' o más'}`, gpu,
            `pantalla de ${screen.join(' × ')} a ${pixelRatio}`, `lienzo de ${canvas.join(' × ')}`,
        ].filter(Boolean).join(' · '),
        refresh: (refresh) => `Pantalla: ${Math.round(refresh)} cuadros por segundo`,
        interrupted: 'Se interrumpió: la página tiene que quedar a la vista hasta el final.',
        copied: 'Informe copiado.',
        notCopied: 'No se pudo copiar. Descargá el informe.',
        file: 'nudario-rendimiento',
    }),
    /** La ventana para exportar. Todo en milímetros; `gap`: entre hebras; `width`: de la cinta, 0 si es una cuerda. */
    export: Object.freeze({
        sizes: ({size, thickness, gap, width = 0}) => [
            `El lado más largo mide ${size} mm, y la ${width === 0 ? `cuerda, ${millimeters(thickness)} de grosor`
                : `cinta, ${millimeters(width)} de ancho y ${millimeters(thickness)} de espesor`}.`,
            gap === Infinity ? '' : gap < 0 ? 'Hay hebras que se superponen: impresas salen pegadas.'
                : gap < PRINTABLE_GAP ? 'Hay hebras que casi se tocan: impresas pueden quedar pegadas.'
                    : `Entre hebras quedan al menos ${millimeters(gap)}.`,
            gap < PRINTABLE_GAP
                ? `Para separarlas, bajá el ${width === 0 ? 'grosor' : 'ancho'} o usá la repulsión cercana.` : '',
        ].filter(Boolean).join(' '),
    }),
    /** Por TourId (ui/tours.js): un texto por paso. */
    tours: Object.freeze({
        trefoil: {
            title: '¿Por qué el trébol no se desata?',
            steps: [
                'Tirá de la cuerda todo lo que quieras: cambia de forma, pero no se suelta. ¿Será que falta paciencia? '
                + 'Probar no alcanza: hace falta una demostración.',
                'En cada pared está su diagrama. Por más que muevas la cuerda, solo puede cambiar de tres maneras: R1, '
                + 'R2 y R3. Tirá de ella y vas a ver dónde ocurren.',
                'Ahora, tres colores: en cada cruce, los tres arcos son todos iguales o todos distintos. El trébol se '
                + 'puede pintar usando los tres, y ninguno de esos movimientos cambia eso.',
                'Este es un círculo enredado. Un círculo sin cruces tiene un solo color, y por más que se lo enrede '
                + 'sigue igual: no se colorea. El trébol sí. Entonces nunca puede volverse un círculo.',
            ],
        },
        circle: {
            title: '¿Es un nudo o parece?',
            steps: [
                'Tiene muchos cruces y parece bien anudado. A simple vista no se sabe. Una pista está en los datos: su '
                + 'polinomio de Alexander es 1, igual que el de un círculo.',
                'Con la repulsión lejana, cada parte de la cuerda se aleja de las demás. En unos segundos se abre '
                + 'sola: era un círculo enredado.',
                'Este es el ocho. Su polinomio no es 1, y eso alcanza para saber que no se deshace. Al revés no vale: '
                + 'hay nudos de verdad que también dan 1.',
            ],
        },
        rings: {
            title: '¿Qué mantiene unidos a los anillos?',
            steps: [
                'Dos anillos enganchados. Los signos de los cruces entre uno y otro suman lo mismo en las tres '
                + 'paredes, y no da cero: por eso no se pueden separar.',
                'En el enlace de Whitehead la suma da cero, y sin embargo tampoco se sueltan. Que dé cero no prueba '
                + 'nada: hay que mirar otro invariante.',
                'En los anillos borromeos, ningún par está enganchado. Si se saca uno cualquiera, los otros dos quedan '
                + 'sueltos: probalo con los colores de «Quitar una cuerda». Los tres juntos no se separan.',
            ],
        },
        four: {
            title: '¿Y con una dimensión más?',
            steps: [
                'En tres dimensiones el trébol no se deshace sin cortarlo: para eso, dos tramos tendrían que '
                + 'atravesarse.',
                'Este es el mismo trébol girando en cuatro dimensiones. Parece que se atraviesa, pero lo que se ve es '
                + 'su proyección: en 4D no se toca nunca.',
                'Con ese lugar de más, dos tramos se esquivan pasando a distinta altura en la cuarta dimensión, que '
                + 'muestra el color. Así todo nudo se desata.',
            ],
        },
        loose: {
            title: '¿Qué hace falta para soltarlo?',
            steps: [
                'Moviendo la cuerda, el trébol no se desata. ¿Y si una hebra pudiera atravesar a otra? Tocá uno de los '
                + 'tres cruces de la pared z.',
                'En el cinquefoil no alcanza con un cambio. Tocá un cruce de la pared z, mirá qué nudo queda, y '
                + 'seguí. ¿Cuántos hacen falta para llegar al círculo?',
                'En un enlace también se puede sacar una cuerda. En esta cadena da lo mismo cuál: probá con un color '
                + 'de «Quitar una cuerda», y se sueltan todas.',
            ],
        },
        shake: {
            title: '¿Se puede desatar sacudiéndolo?',
            steps: [
                'Este enredo parece un nudo. Dos ondas recorren la cuerda y la sacuden: esperá unos segundos, y mirá '
                + 'cómo se va aflojando.',
                'Ahora, además, la repulsión lejana separa las partes de la cuerda. En unos segundos se abre: era un '
                + 'círculo, sin nada atado.',
                'El trébol, con las mismas ondas. Se mueve igual, pero no se suelta por más que esperes: sin cortar '
                + 'la cuerda no hay manera.',
                'Con el período al mínimo la cuerda vibra, y a ratos el nudo se aprieta en un tramo corto. Apagá '
                + '«Ondas»: se va aflojando, pero sigue atado.',
            ],
        },
    }),
    tourStep: (step, total) => `${step} de ${total}`,
    tourNext: 'Siguiente',
    tourEnd: 'Terminar',
    /** El desafío de desanudar. `progress`: por Progress (core/games/unknotting.js), según los cambios hechos. */
    unknotting: Object.freeze({
        count: (count) => plural(count, 'cambio', 'cambios'),
        level: (symbol, solved) => (solved ? `${symbol} ✓` : symbol),
        levelLabel: (name, solved) => (solved ? `${name}, resuelto` : name),
        progress: Object.freeze({
            start: () => 'Tocá un cruce: la hebra de arriba pasa abajo. ¿Con cuántos cambios, como mínimo, queda un '
                + 'círculo?',
            knotted: () => 'Todavía está anudado. No todos los cruces sirven: algunos lo enredan más.',
            joined: () => 'Uniste dos hebras, y eso corta la cuerda: acá no vale. «Otra vez» empieza de nuevo.',
            minimum: (count) => `¡Quedó un círculo! Fue con ${plural(count, 'cambio', 'cambios')}, y con menos no se `
                + 'puede.',
            more: (count) => `¡Quedó un círculo! Fue con ${plural(count, 'cambio', 'cambios')}, pero se puede con `
                + 'menos.',
        }),
    }),
    turnOff: (name) => `Apagar: ${name}`,
    /** Por OverlayPage: el nombre de la página, para quien no la ve. */
    overlay: Object.freeze({
        encyclopedia: 'Catálogo de nudos y enlaces', 'practical-knots': 'Nudos prácticos',
        'decorative-knots': 'Nudos decorativos',
        game: 'Anudar o no anudar, un juego', theory: 'La teoría detrás de los nudos',
    }),
    /** El juego «Anudar o no anudar». `knot` y `unknot` son Role (core/games/knotting-game.js). */
    game: Object.freeze({
        error: 'No se pudo mostrar el juego en este navegador.',
        crossings: (count) => `${count} cruces`,
        role: Object.freeze({knot: 'Quien anuda', unknot: 'Quien desanuda'}),
        turn: Object.freeze({knot: 'Juega quien anuda', unknot: 'Juega quien desanuda'}),
        yourTurn: 'Te toca',
        thinking: 'Juega la máquina…',
        goal: Object.freeze({
            knot: 'Que al final quede un nudo. Hay que elegir un cruce.',
            unknot: 'Que al final se pueda desatar. Hay que elegir un cruce.',
        }),
        chosen: 'Así quedaría. Tocar el cruce de nuevo lo da vuelta.',
        over: Object.freeze({won: '¡Ganaste!', lost: 'Ganó la máquina'}),
        wins: Object.freeze({knot: 'Ganó quien anuda', unknot: 'Ganó quien desanuda'}),
        /** Cuando la partida termina antes del último cruce. */
        settled: Object.freeze({
            knot: 'Quedó anudado: los cruces que faltan ya no lo cambian.',
            unknot: 'Se puede desatar: los cruces que faltan ya no lo cambian.',
        }),
        favorite: Object.freeze({
            knot: 'Si nadie se equivoca, gana quien anuda.', unknot: 'Si nadie se equivoca, gana quien desanuda.',
        }),
        /** `level` es Level; la primera pasada es la que viene antes al recorrer la cuerda. */
        crossing: (number, level, isChosen) => `Cruce ${number}, ${['sin decidir',
            'la primera pasada va por arriba', 'la primera pasada va por abajo'][level]}${isChosen ? ', elegido' : ''}`,
    }),
    /** La página de nudos decorativos. */
    decorative: Object.freeze({
        error: 'No se pudo mostrar el nudo: hace falta un navegador con WebGL2.',
        /** Por DecorativeKnot (core/knots/decorative.js): de dónde viene, y qué queda al soltarlo. */
        knots: Object.freeze({
            triquetra: {
                name: 'Triqueta',
                origin: 'Tres arcos entrelazados. Abunda en el arte de las islas británicas desde el siglo VII, '
                    + 'más o menos, en manuscritos y en cruces de piedra.',
                inside: 'Es el trébol, el más simple de los nudos. Las tres puntas eran solo una manera de '
                    + 'dibujarlo.',
            },
            solomon: {
                name: 'Nudo de Salomón',
                origin: 'Dos óvalos enlazados. Está en muchos mosaicos romanos, y también en el arte yoruba y '
                    + 'en el islámico.',
                inside: 'No es un nudo sino un enlace: dos cuerdas que se enganchan dos veces. Cada una, sola, '
                    + 'es un círculo.',
            },
            endless: {
                name: 'Nudo infinito',
                origin: 'Uno de los ocho símbolos auspiciosos del budismo tibetano. También es un signo del '
                    + 'hinduismo y del jainismo.',
                inside: 'Esta es su versión más simple, y es un nudo de siete cruces, el 7₄. Los más tejidos '
                    + 'tienen más cruces.',
            },
            valknut: {
                name: 'Valknut',
                origin: 'Tres triángulos entrelazados, en piedras y objetos vikingos y anglosajones. El nombre '
                    + 'es moderno: no se sabe cómo lo llamaban.',
                inside: 'Son los anillos borromeos: ningún par está enganchado, pero los tres no se separan.',
            },
            stafford: {
                name: 'Nudo de Stafford',
                origin: 'El emblema de Staffordshire, en Inglaterra. La familia Stafford lo usa al menos desde '
                    + 'el siglo XV, en el sello de Joan de Stafford.',
                inside: 'Es el nudo simple, el que se hace sin pensar en cualquier hilo. Con las puntas unidas '
                    + 'queda el trébol.',
            },
            savoy: {
                name: 'Nudo de Saboya',
                origin: 'La divisa de la casa de Saboya, que reinó en Italia. Su lema dice que aprieta, pero no '
                    + 'obliga.',
                inside: 'Es el nudo en ocho, el mismo que se usa como tope. Con las puntas unidas tiene cuatro '
                    + 'cruces.',
            },
            bowen: {
                name: 'Nudo Bowen',
                origin: 'Un cuadrado con un lazo en cada esquina, de la heráldica galesa. Se llama así por '
                    + 'James Bowen, que murió en 1629.',
                inside: 'No es ningún nudo: los cuatro lazos se deshacen y queda un círculo. Sus cruces eran '
                    + 'puro adorno.',
            },
            isfahan: {
                name: 'Medallón de Isfahán',
                origin: 'Está en la tapa de una caja con cerradura de combinación, en plata y cobre. La hizo en 1200 '
                    + 'o 1201 Muhammad ibn Hamid al-Asturlabi al-Isfahani, fabricante de astrolabios, quizás en '
                    + 'Isfahán, Irán. Se conserva en la Colección David, en Copenhague.',
                inside: 'Es un enlace de cinco cuerdas y 84 cruces, y no se puede dibujar con menos. Cuatro son '
                    + 'círculos; la quinta, seis tréboles seguidos.',
            },
            cloverleaf: {
                name: 'Trébol de cuatro hojas',
                origin: 'Uno de los nudos básicos del arte chino de anudar. También se hace en Japón y en '
                    + 'Corea. Su nombre chino es el de una planta, la acedera.',
                inside: 'No tiene que ver con el nudo trébol. Con las puntas unidas es un nudo de más de '
                    + 'diez cruces, que no está en las tablas.',
            },
            'pan-chang': {
                name: 'Pan Chang',
                origin: 'El nudo infinito, atado en cuerda: un ciclo sin comienzo ni fin. Aparece en una '
                    + 'pintura de un emperador chino de la dinastía Song del Sur.',
                inside: 'Sigue siendo un nudo, y uno muy enredado: afloja, pero no se desarma. Tiene '
                    + 'demasiados cruces para buscarlo en las tablas.',
            },
            'turks-head': {
                name: 'Cabeza de turco',
                origin: 'Un tejido de los marineros, alrededor de un palo o chato, como esterilla. En el timón '
                    + 'marcaba el rayo que queda arriba al ir derecho.',
                inside: 'Es una trenza cerrada en círculo. Ningún cruce le sobra, así que no se simplifica: '
                    + 'solo se acomoda.',
            },
            'monkeys-fist': {
                name: 'Puño de mono',
                origin: 'Va en la punta de una cuerda liviana, para que pese y se la pueda lanzar del barco '
                    + 'al muelle. También se usa de adorno, en gemelos de camisa.',
                inside: 'Son tres rollos de tres vueltas, todos de la misma cuerda. Con las puntas unidas '
                    + 'no se deshace, y quedan enganchados.',
            },
            'true-lovers': {
                name: 'Nudo de los enamorados',
                origin: 'Dos nudos simples que se abrazan. Varios nudos llevan este nombre. Los marineros '
                    + 'lo usaban en anillos de boda, hechos con alambre de oro.',
                inside: 'Con las puntas unidas es el 8₁₉, un nudo de ocho cruces. Aunque se hace con dos '
                    + 'nudos simples, ya no se los puede separar.',
            },
        }),
        /** Por State (ui/decorative-page.js). */
        states: Object.freeze({
            drawn: 'Con su forma de siempre', closing: 'Se unen las puntas', loosening: 'Se acomoda solo',
            settled: 'Acomodado',
        }),
        /** Antes de soltarlo. */
        drawn: Object.freeze({
            closed: 'Al soltarlo, la cuerda se afloja y busca lugar, sin atravesarse. Así se ve qué nudo hay '
                + 'debajo.',
            ends: 'Tiene dos puntas. Al soltarlo primero se unen, para que el nudo no se escape, y después se '
                + 'acomoda.',
        }),
        release: 'Soltar',
        restore: 'Volver a armarlo',
        /** Lo que sale de las vueltas y los picos de una cabeza de turco. */
        weave: ({
                    leads,
                    bights,
                    ropes,
                    crossings
                }) => `${leads} × ${bights}: ${crossings} cruces y ${plural(ropes, 'cuerda',
            'cuerdas')}. ${ropes === 1 ? 'Alcanza con una porque los dos números no tienen divisores en común.'
            : `Son ${ropes} porque es el mayor divisor común de los dos números.`}`,
    }),
    /** La página de nudos prácticos. */
    practical: Object.freeze({
        error: 'No se pudo mostrar el nudo: hace falta un navegador con WebGL2.',
        /** Por PracticalKnot (core/rope/practical-knots.js). */
        knots: Object.freeze({
            reef: {
                name: 'Nudo llano',
                note: 'Dos medios nudos, el segundo al revés que el primero. Se usa para ceñir algo con las dos '
                    + 'puntas de una cuerda. Para unir dos cuerdas hay nudos más seguros, como la vuelta de '
                    + 'escota.',
                steps: Object.freeze([
                    'Las dos cuerdas, enfrentadas. Se atan entre sí con las dos puntas a la vez.',
                    'El primer medio nudo: cada punta da una vuelta alrededor de la otra cuerda.',
                    'Las puntas vuelven, y hacen el segundo medio nudo al revés que el primero.',
                    'Cada punta sale junto a la parte firme de su propia cuerda. Así se reconoce el llano.',
                ]),
            },
            granny: {
                name: 'Nudo de la abuela',
                note: 'Un llano mal hecho: los dos medios nudos van para el mismo lado. Se parecen mucho. '
                    + 'Compará cuánto aguanta cada uno.',
                steps: Object.freeze([
                    'Las dos cuerdas, enfrentadas, como en el llano.',
                    'El primer medio nudo: igual que en el llano.',
                    'El segundo medio nudo va para el mismo lado que el primero. Es la única diferencia.',
                    'Parece un llano, pero las vueltas no se oponen.',
                ]),
            },
            thief: {
                name: 'Nudo ladrón',
                note: 'Parece un llano, pero las dos colas quedan en diagonal, y no del mismo lado. '
                    + 'Necesita más fricción que el llano para aguantar.',
                steps: Object.freeze([
                    'Las dos cuerdas, enfrentadas.',
                    'Una se dobla y vuelve: esa curva se llama seno.',
                    'La otra entra en el seno, y rodea sus dos ramas.',
                    'Vuelve a pasar por el seno. Su punta sale en diagonal con la otra: en el llano, las '
                    + 'dos salen del mismo lado.',
                ]),
            },
            grief: {
                name: 'Abuela ladrona',
                note: 'Junta los dos defectos: los medios nudos del de la abuela y las colas en diagonal del '
                    + 'ladrón. Al tirar, las dos cuerdas giran como engranajes, y se suelta. En inglés se llama '
                    + '«grief knot».',
                steps: Object.freeze([
                    'Las dos cuerdas, enfrentadas.',
                    'Una se dobla y vuelve: esa curva se llama seno.',
                    'La otra entra en el seno, y rodea sus dos ramas.',
                    'Vuelve a pasar por el seno, pero al revés que en el ladrón. Las colas salen en diagonal.',
                ]),
            },
            sheet: {
                name: 'Vuelta de escota',
                note: 'Une dos cuerdas, también de distinto grosor. Está hecha igual que el as de guía, '
                    + 'pero con dos cuerdas. Floja, sin carga, tiende a aflojarse.',
                steps: Object.freeze([
                    'Las dos cuerdas, enfrentadas.',
                    'La primera se dobla y vuelve: esa curva se llama seno.',
                    'La segunda entra en el seno.',
                    'Rodea las dos ramas del seno.',
                    'Se cruza con su propia parte firme, y queda apretada contra el seno.',
                ]),
            },
            fisherman: {
                name: 'Doble pescador',
                note: 'Une dos cuerdas: cada una se ata alrededor de la otra. Al cargarlo, los dos nudos se'
                    + ' juntan. Es de los que aguantan con menos fricción, y después cuesta mucho '
                    + 'desatarlo.',
                steps: Object.freeze([
                    'Las dos cuerdas, una al lado de la otra, desde lados opuestos.',
                    'La primera da dos vueltas alrededor de la otra y de sí misma.',
                    'Vuelve por adentro de sus propias vueltas, y sale.',
                    'La segunda hace lo mismo del otro lado. Al cargarlas, los dos nudos se juntan.',
                ]),
            },
            zeppelin: {
                name: 'Nudo de Zepelín',
                note: 'Une dos cuerdas con dos nudos simples enlazados. Aguanta con muy poca fricción, y en la '
                    + 'realidad se desata fácil aunque haya cargado mucho.',
                steps: Object.freeze([
                    'Las dos cuerdas, enfrentadas.',
                    'La primera hace un lazo, como un 6: la punta cruza por encima de su parte firme.',
                    'La segunda hace otro lazo debajo, como un 9: la punta cruza por debajo de su parte firme.',
                    'La primera punta baja, rodea los bordes de los dos lazos y sube por el agujero común.',
                    'La segunda hace lo mismo al revés: sube, rodea los bordes y baja por el agujero.',
                ]),
            },
            butterfly: {
                name: 'Nudo mariposa',
                note: 'Une dos cuerdas, y es el lazo mariposa de los escaladores, cortado. Se parece al Zepelín, '
                    + 'porque también son dos nudos simples enlazados, pero necesita más fricción.',
                steps: Object.freeze([
                    'Las dos cuerdas, enfrentadas.',
                    'Se retuercen entre sí una vuelta: quedan dos cruces, y un ojo entre ellos.',
                    'Las dos puntas se doblan y bajan por el frente, a los costados del ojo.',
                    'Pasan por detrás de las partes firmes y salen por el ojo, para adelante.',
                ]),
            },
            carrick: {
                name: 'Nudo Carrick',
                note: 'Une cuerdas gruesas, que cuesta doblar. En sus ocho cruces, cada cuerda pasa una vez por '
                    + 'arriba y otra por abajo. Al cargarlo se deforma y corre bastante antes de apretarse.',
                steps: Object.freeze([
                    'Las dos cuerdas, enfrentadas.',
                    'La primera hace un lazo: la punta cruza por encima de su parte firme.',
                    'La segunda cruza el lazo por encima, pasa por debajo de la parte firme de la primera, y por '
                    + 'encima de su cola.',
                    'Vuelve por el lazo: por debajo de un borde, por encima de sí misma, y por debajo del otro. '
                    + 'Las colas quedan en diagonal.',
                ]),
            },
            clove: {
                name: 'Ballestrinque',
                note: 'Dos vueltas al poste que se cruzan por encima. La diagonal aprieta las dos partes de la '
                    + 'cuerda.',
                steps: Object.freeze([
                    'La punta llega al poste.',
                    'Una vuelta alrededor del poste.',
                    'La punta cruza por encima de la primera vuelta.',
                    'Otra vuelta, para el mismo lado, más arriba.',
                    'La punta pasa por debajo de su propio cruce, y sale al lado del comienzo.',
                ]),
            },
            cow: {
                name: 'Presilla de alondra',
                note: 'Un ballestrinque con la segunda vuelta al revés. Está hecha para tirar de las dos puntas a '
                    + 'la vez. Acá se carga una sola, y necesita más fricción que el ballestrinque.',
                steps: Object.freeze([
                    'La punta llega al poste.',
                    'Una vuelta alrededor del poste.',
                    'La punta sube por el frente, por encima de la cuerda: ese tramo es el puente.',
                    'Otra vuelta, pero para el otro lado.',
                    'La punta sale por debajo del puente, al lado del comienzo.',
                ]),
            },
            constrictor: {
                name: 'Constrictor',
                note: 'Un ballestrinque en que las dos puntas, además, se enroscan debajo de la diagonal. '
                    + 'Es para ceñir algo: se aprieta tirando de las dos puntas, y después cuesta mucho '
                    + 'desatarlo.',
                steps: Object.freeze([
                    'La punta llega al poste.',
                    'Una vuelta alrededor del poste.',
                    'La punta cruza por encima de la primera vuelta. Hasta acá, es igual que el ballestrinque.',
                    'Otra vuelta, para el mismo lado, más arriba.',
                    'La punta pasa por debajo de la diagonal, y ahí se enrosca con el comienzo de la '
                    + 'cuerda. Se aprieta tirando de las dos.',
                ]),
            },
            turns: {
                name: 'Dos vueltas al poste',
                note: 'No es un nudo: la cuerda solo rodea el poste. Compará con el ballestrinque, que también '
                    + 'da dos vueltas.',
                steps: Object.freeze([
                    'La punta llega al poste.',
                    'Una vuelta.',
                    'Otra vuelta, al lado de la primera.',
                    'La punta sale. Nada la aprieta: hay que sostenerla.',
                ]),
            },
            'half-hitches': {
                name: 'Vuelta redonda y dos cotes',
                note: 'La cuerda rodea el poste una vuelta y media, y se ata a sí misma con dos cotes. Las '
                    + 'vueltas al poste se llevan casi toda la carga, y a los cotes les llega poca.',
                steps: Object.freeze([
                    'La punta llega al poste.',
                    'Lo rodea una vuelta y media: eso es la vuelta redonda.',
                    'Vuelve hacia la parte firme de la cuerda.',
                    'Rodea la firme y cruza por encima de sí misma: es el primer cote.',
                    'Otra vuelta para el mismo lado, más lejos del poste, y sale por debajo de su propio cruce: '
                    + 'el segundo cote.',
                ]),
            },
            noose: {
                name: 'Lazo corredizo',
                note: 'La punta se ata con un nudo simple alrededor de la propia cuerda, que pasa por adentro. Al '
                    + 'soltar la cola, el lazo corre hasta cerrarse sobre el poste.',
                steps: Object.freeze([
                    'La punta llega al poste.',
                    'Rodea el poste y vuelve hacia la cuerda firme.',
                    'Sigue al lado de la firme, y empieza a rodear las dos.',
                    'Termina la vuelta alrededor de las dos.',
                    'Pasa por adentro de esa vuelta. La firme queda libre para correr.',
                ]),
            },
            overhand: {
                name: 'Nudo simple',
                note: 'El más básico, y un tope para que la cuerda no se escape de un agujero. Se aprieta '
                    + 'tirando de las dos puntas.',
                steps: Object.freeze([
                    'Una cuerda, sin nada.',
                    'La punta cruza por encima de la cuerda, y queda un lazo.',
                    'Da la vuelta por detrás, y asoma por el lazo.',
                    'Sale del lazo por encima. Se aprieta tirando de las dos puntas.',
                ]),
            },
            bowline: {
                name: 'As de guía',
                note: 'Un lazo que no se corre. La cuerda firme hace una vuelta, y la punta entra por ahí, pasa por '
                    + 'detrás de la firme y vuelve a salir por donde entró.',
                steps: Object.freeze([
                    'La cuerda firme viene de la carga.',
                    'Antes de llegar al poste, hace una vuelta chica que se cruza por encima.',
                    'La punta rodea el poste.',
                    'Entra en la vuelta chica, desde abajo.',
                    'Pasa por detrás de la cuerda firme.',
                    'Vuelve a bajar por la misma vuelta. La punta queda adentro del lazo.',
                ]),
            },
            'eight-loop': {
                name: 'Ocho doble',
                note: 'Un lazo que no se corre: la punta recorre dos veces el mismo ocho. Es el nudo con que se '
                    + 'ata la cuerda al arnés de escalada. Después de mucha carga cuesta desatarlo.',
                steps: Object.freeze([
                    'La cuerda, sin nada.',
                    'Se hace un ocho, flojo, con la punta larga.',
                    'La punta rodea el poste.',
                    'Vuelve a entrar en el ocho por donde salió, al lado de la primera hebra.',
                    'La sigue por todo el camino, y sale junto a la parte firme.',
                ]),
            },
            eight: {
                name: 'Nudo en ocho',
                note: 'Un tope con media vuelta más que el nudo simple, y más grande.',
                steps: Object.freeze([
                    'Una cuerda, sin nada.',
                    'La punta cruza por encima de la cuerda, y queda un lazo.',
                    'Sigue de largo y rodea el lazo por afuera.',
                    'Entra en el lazo, por arriba.',
                    'Sale por debajo del lazo, y cruza por encima de su propia vuelta.',
                ]),
            },
            prusik: {
                name: 'Prusik',
                note: 'Un cordín que rodea una cuerda más gruesa. Con carga se agarra; sin carga, la mano lo corre. '
                    + 'Acá la cuerda gruesa es rígida, y la atraviesan dos trabas, una en cada extremo.',
                steps: Object.freeze([
                    'La punta del cordín llega a la cuerda gruesa.',
                    'Dos vueltas hacia arriba.',
                    'Baja por encima de las vueltas: ese tramo es el puente.',
                    'Otras dos vueltas, desde abajo hacia el medio.',
                    'La punta sale por debajo del puente, al lado de la otra. Si el cordín es un anillo, se '
                    + 'lo pasa por adentro de sí mismo.',
                ]),
            },
            klemheist: {
                name: 'Klemheist',
                note: 'También se lo llama Machard. Hace lo mismo que el Prusik: con carga se agarra a la cuerda '
                    + 'gruesa, y sin carga la mano lo corre. Pero las vueltas van todas para el mismo lado, y la '
                    + 'carga cuelga del seno de arriba.',
                steps: Object.freeze([
                    'La punta del cordín llega a la cuerda gruesa.',
                    'Una vuelta y media hacia arriba.',
                    'Se dobla y vuelve: ese seno abraza a la otra parte del cordín.',
                    'Baja al lado de la primera hebra, por el mismo camino.',
                    'Sube por afuera y pasa por el seno, al lado de la otra. Si el cordín es un anillo, se hacen '
                    + 'las dos hebras a la vez.',
                ]),
            },
            'taut-line': {
                name: 'Tensor',
                note: 'El de los vientos de una carpa. Se ata a su propia cuerda: con carga se agarra, y sin ella '
                    + 'la mano lo corre, para tensar o aflojar. En inglés, «taut-line hitch».',
                steps: Object.freeze([
                    'La punta llega al poste.',
                    'Lo rodea y vuelve hacia la parte firme de la cuerda.',
                    'Da dos vueltas alrededor de la firme, acercándose al poste.',
                    'Cruza por encima de las dos vueltas, para el otro lado.',
                    'Una vuelta más, afuera del lazo, y sale por debajo de su propio cruce.',
                ]),
            },
        }),
        /** Atar paso a paso: los textos de cada paso están en `knots`. */
        tying: Object.freeze({
            step: (number, count) => `Paso ${number} de ${count}`, next: 'Siguiente', load: 'Cargarlo',
        }),
        /** Por Outcome (core/rope/trial.js). */
        outcomes: Object.freeze({
            rest: 'Sin carga', slips: 'Se corre…', held: 'Quieto', holds: 'Aguanta', loose: 'Se soltó',
            tied: 'Sigue atado', opens: 'Se abre', slides: 'Corre', blocked: 'Chocó con la traba',
            stopped: 'Lo frena la traba',
        }),
        /** Ídem, qué hacer o qué significa. `tight`: el tope, mientras se tira de él. */
        details: Object.freeze({
            rest: 'Subí la carga para tirar de la cuerda.',
            slips: 'La fricción no alcanza a frenar la cuerda.',
            holds: 'Nadie sostiene la cola: alcanza con la fricción.',
            loose: 'La fricción no alcanzó. Probá con más, o con otro nudo.',
            tight: 'Soltá las puntas para ver si queda atado.',
            tied: 'Nadie tira, y la fricción no lo deja abrirse.',
            opens: 'Sin suficiente fricción, la cuerda se endereza y el nudo se afloja.',
        }),
        /** Con la cola sostenida. @param {number} times — la carga sobre lo que hace la mano */
        pulling: (times) => (times > 1
            ? `La carga es ${times.toLocaleString('es', {maximumFractionDigits: 1})} veces la fuerza de la mano que `
            + 'sostiene la cola. Soltala.'
            : 'La mano que sostiene la cola hace tanta fuerza como la carga.'),
        tail: Object.freeze({release: 'Soltar la cola', hold: 'Sostener la cola'}),
        tails: Object.freeze({release: 'Soltar las colas', hold: 'Sostener las colas'}),
        stopper: Object.freeze({release: 'Soltar las puntas', hold: 'Tirar de las puntas'}),
        /** El Prusik y el Klemheist. `pushed`: sin carga, antes de que se mueva. */
        grip: Object.freeze({
            release: 'Quitar la carga y empujar', hold: 'Volver a cargar',
            details: Object.freeze({
                rest: 'Subí la carga para tirar del cordín.',
                pushed: 'La mano empuja el nudo a lo largo de la cuerda gruesa.',
                slips: 'La fricción no alcanza a frenar el cordín.',
                holds: 'La carga aprieta las vueltas. Quitala para ver si se lo puede mover.',
                slides: 'Sin carga, las vueltas se aflojan y la mano lo mueve. Volvé a cargarlo.',
                blocked: 'La mano empuja, pero las vueltas no pasan la traba. Volvé a cargarlo.',
            }),
            /** `share`: qué parte de la carga sostiene la traba de abajo, de 0 a 1. */
            stopped: (share) => (share >= 1 ? 'Resbaló hasta abajo, y la traba sostiene toda la carga.'
                : `Resbaló hasta abajo: la traba sostiene cerca del ${Math.round(100 * share)} % de la carga, y la `
                + 'fricción, el resto.'),
        }),
        /** El tensor. `held`: mientras sube la carga, y la mano lo ajusta. */
        tensioner: Object.freeze({
            rest: 'Subí la carga para tirar de la cuerda.',
            held: 'La mano ajusta el nudo tirando de la cola, mientras sube la carga.',
            pushed: 'La mano empuja el nudo a lo largo de la cuerda firme.',
            slips: 'La fricción no alcanza: el nudo se corre sobre la cuerda firme.',
            holds: 'La carga aprieta las vueltas contra la cuerda firme. Quitala para ver si se lo puede mover.',
            slides: 'Sin carga, la mano lo corre y el lazo cambia de tamaño. Volvé a cargarlo.',
        }),
    }),
    /** La página de teoría. */
    theory: Object.freeze({
        error: 'No se pudieron calcular los diagramas y las tablas. El texto está completo.',
        view: (crossings) => plural(crossings, 'cruce', 'cruces'),
        linkingColumns: Object.freeze(['Enlace', 'Cruces entre cuerdas', 'Número de enlace']),
        jonesColumns: Object.freeze(['Nudo', 'Polinomio de Jones', 'El de su imagen en el espejo']),
        chirality: Object.freeze({
            /** `sum`: la de los signos de sus cruces. */
            name: (sum) => (sum > 0 ? 'Trébol derecho: tres cruces +' : 'Trébol izquierdo: tres cruces −'),
            turn: 'Girar',
            turnOne: (name) => `Girar. ${name}`,
            /** Por TurnStage. */
            stages: Object.freeze({
                rest: 'Cada uno es la imagen del otro en un espejo puesto entre los dos.',
                turning: 'Girando…',
                half: 'Media vuelta: ahora las dos siluetas son iguales, pero en cada cruce pasa por arriba la otra '
                    + 'hebra.',
                done: 'Volvió a su lugar, y en ningún momento fue igual al de al lado.',
            }),
        }),
        perko: Object.freeze({
            play: 'Mover',
            pause: 'Pausa',
            name: (symbol) => `${symbol} en la tabla de Rolfsen`,
            /** `sum`: la de los signos. `counts`: movimientos hasta ahí, de R1, R2 y R3. `last`: ya llegó. */
            state: ({crossings, sum, counts, last}) => [
                `${plural(crossings, 'cruce', 'cruces')}, y sus signos suman ${sum}.`,
                counts.some(Boolean) ? `Movimientos: ${counts[0]} de R1, ${counts[1]} de R2 y ${counts[2]} de R3.`
                    : 'Todavía no hubo movimientos.',
                last ? 'Llegó: los dos son el mismo nudo.' : '',
            ].filter(Boolean).join(' '),
        }),
        /** `repeats`: veces que la cuerda pasa por arriba dos veces seguidas. */
        alternation: (symbol, repeats) => (repeats === 0 ? `${symbol}: siempre alterna`
            : `${symbol}: ${plural(repeats, 'vez', 'veces')} pasa por arriba dos cruces seguidos`),
        /** `count`: «5 arcos». `pairs`: qué columnas une cada fila. */
        arcs: (symbol, count, pairs) => `${symbol}, con ${count}: ${pairs}`,
        /** `word`: los cruces, «σ₁σ₂⁻¹». */
        braid: (symbol, word, strands) => `${symbol}, con ${strands} hebras: ${word}`,
        /** El banco de trenzas. `letter`: un cruce, como «σ₁⁻¹». */
        braidBench: Object.freeze({
            strands: (count) => `${count} hebras`,
            add: (letter) => `Agregar ${letter}`,
            flip: (number, letter) => `Cruce ${number}, ${letter}: invertirlo`,
            empty: (strands) => `Sin cruces, al cerrarla quedan ${strands} círculos sueltos.`,
        }),
        capstanColumn: 'Alrededor del poste',
        capstanRow: (turns) => (turns < 1 ? 'Media vuelta' : plural(turns, 'vuelta', 'vueltas')),
        times: (value) => value.toLocaleString('es', {maximumFractionDigits: value < 10 ? 1 : 0}),
        celtic: Object.freeze({
            /** Por Layout: la cuenta de las cuerdas, sin muros. */
            plain: Object.freeze({
                panel: (columns, rows, ropes, summary) => `Sin muros, mcd(${columns}, ${rows}) = ${ropes}: ${summary}`,
                wheel: (sectors, rings, ropes, summary) => `Sin muros, mcd(${sectors}, 2 · ${rings}) = ${ropes}: ${
                    summary}`,
            }),
            /** `before`: cuántas cuerdas había sin muros. */
            walls: (count, before, summary) => `Con ${plural(count, 'muro', 'muros')}: ${summary} Sin muros ${
                before === 1 ? 'era una sola cuerda' : `eran ${before}`}.`,
        }),
        automaton: Object.freeze({
            run: 'Correr',
            pause: 'Pausar',
            t: (t) => `t = ${String(t).replace('-', MINUS)}`,
            modulus: (n) => `N = ${n}`,
            arc: (number, value) => `Arco ${number}, vale ${value}`,
            /**
             * Cómo está. `crossing`: el que se acaba de corregir, o null; `broken`: cuántos no cumplen; `singleValue`:
             * todos los arcos valen lo mismo; `period`: pasos del ciclo, o null.
             */
            state: ({steps, crossing, broken, singleValue, period}) => {
                const repaired = crossing === null ? '' : `Paso ${steps}: se corrigió ${crossing}. `;
                if (broken === 0) {
                    return `${repaired}En equilibrio, ${singleValue ? 'con el mismo número en todos los arcos'
                        : 'y con más de un número'}.`;
                }
                const left = `${plural(broken, 'cruce no cumple', 'cruces no cumplen')}.`;
                return repaired + (period === null ? left
                    : `Es un ciclo: cada ${period} pasos vuelve al mismo estado, y no se equilibra nunca.`);
            },
        }),
        catalogColumns: Object.freeze(
            ['Nudo', 'Símbolo', 'Polinomio', 'Determinante', 'Se colorea con tres', 'Género mínimo']),
        /** Un arco del diagrama para colorear; `color`, 0..2, o null sin pintar. */
        arc: (number, color) => `Arco ${number}, ${color === null ? 'sin pintar' : `color ${color + 1}`}`,
        /**
         * Cómo va el coloreo. `missing`: arcos sin pintar; `wrong`: cruces que no cumplen la regla; `single`: todos del
         * mismo color; `solvable`: existe alguno con más de uno.
         */
        coloring: ({missing, wrong, single, solvable}) => {
            const left = missing === 1 ? 'Falta pintar un arco.' : `Falta pintar ${missing} arcos.`;
            if (wrong) {
                const where = wrong === 1 ? 'el cruce marcado' : `los ${wrong} cruces marcados`;
                const rest = missing ? left : solvable ? 'Probá otra combinación.'
                    : 'En este nudo, con más de un color no se puede.';
                return `No se cumple en ${where}: hay dos colores justos. ${rest}`;
            }
            if (missing) return left;
            return single ? 'Se cumple, pero con un solo color siempre se puede. Probá usar más.'
                : '¡Se cumple, y con más de un color! Entonces no se puede deshacer.';
        },
    }),
    /** Nombre y nota en la app de uno que está solo en el catálogo. */
    unnamed: ({symbol, components, crossings, torus}) => ({
        name: `${components > 1 ? 'Enlace' : 'Nudo'} ${torus ? 'tórico ' : ''}${symbol}`,
        note: crossings === 0 && components > 1 ? `Del catálogo: ${components} círculos sueltos, sin ningún cruce.`
            : `Del catálogo: ${plural(crossings, 'cruce', 'cruces')} como mínimo.`,
    }),
    encyclopedia: Object.freeze({
        error: 'No se pudo armar el catálogo: hace falta un navegador más nuevo.',
        /** Debajo del símbolo, en la ficha. */
        shortName: ({id, known, crossings, components, same}) => (SPANISH.knots[known ?? id]?.name
            ?? (crossings === 0 ? (components > 1 ? 'Círculos sueltos' : 'Círculo') : same ? `= ${same}` : '')),
        title: (entry) => [entry.symbol, SPANISH.encyclopedia.shortName(entry)].filter(Boolean)
            .join(entry.same ? ' ' : ' · '),
        /** En lugar de `shown`, mientras se calculan los invariantes. */
        measuring: 'Calculando…',
        shown: (shown, all) => (shown === all ? `Están los ${all}.` : shown === 0
            ? 'Ninguno cumple con todos los filtros.' : `Se ven ${shown} de ${all}.`),
        count: (items) => {
            const links = items.filter(({entry}) => entry.components > 1).length, knots = items.length - links;
            return [knots && plural(knots, 'nudo', 'nudos'), links && plural(links, 'enlace', 'enlaces')]
                .filter(Boolean).join(' y ');
        },
        /** La opción de no filtrar. */
        any: 'Todos',
        /** Por valor de Filter (ui/encyclopedia-page.js): su nombre, y cada opción. En los de sí o no, 0 es sí. */
        filters: Object.freeze({
            crossings: 'Cruces', components: 'Cuerdas', alternating: 'Alternancia', tricolor: 'Tricolorabilidad',
            mirror: 'Quiralidad', prime: 'Primos', bridges: 'Puentes',
        }),
        choices: Object.freeze({
            crossings: String, components: String, bridges: String,
            alternating: (value) => (value === 0 ? 'Alternantes' : 'No alternantes'),
            tricolor: (value) => (value === 0 ? 'Tricoloreables' : 'No tricoloreables'),
            mirror: (value) => (value === 0 ? 'Iguales a su espejo' : 'Quirales'),
            prime: (value) => ['Primos', 'Compuestos', 'Ni uno ni otro'][value],
        }),
        /** Por valor de Grouping (ui/encyclopedia-page.js): qué mide, y el título de cada grupo. */
        explanations: Object.freeze({
            crossings: 'La menor cantidad de cruces con que se lo puede dibujar. Es la clasificación clásica: el '
                + 'número grande del símbolo.',
            components: 'Cuántas cuerdas cerradas tiene. Con una sola es un nudo; con más, un enlace.',
            determinant: 'El valor absoluto del polinomio de Alexander en t = −1. En un nudo es siempre impar; en un '
                + 'enlace, par.',
            genus: 'La cantidad de agujeros de la superficie más simple que tiene a la cuerda como borde. En un enlace '
                + 'depende del sentido de cada cuerda: acá, el que trae, y es la cota que da el polinomio de '
                + 'Alexander.',
            bridges: 'Mirándolo de costado, la cuerda sube y baja: es la menor cantidad de máximos que se puede '
                + 'lograr.',
            colorings: 'De cuántas maneras se pintan los arcos con más de un color, siguiendo la regla de los tres '
                + 'colores.',
            alternating: 'Si tiene un diagrama en que cada cuerda pasa siempre una vez por arriba y una por abajo. Los '
                + 'que no lo tienen recién aparecen con seis cruces en los enlaces, y con ocho en los nudos.',
            mirror: 'Si se lo puede llevar a su imagen en el espejo moviendo la cuerda, sin mirar en qué sentido se la '
                + 'recorre.',
            prime: 'Un nudo es primo si no se obtiene atando otros dos, uno a continuación del otro. Si se obtiene '
                + 'así, es compuesto: el símbolo dice de qué primos, y un asterisco, que va la imagen en el espejo. El '
                + 'círculo no es ni uno ni otro, como el 1 entre los números. Tampoco lo son varios círculos sueltos.',
        }),
        groups: Object.freeze({
            crossings: (n) => plural(n, 'cruce', 'cruces'),
            components: (n) => plural(n, 'cuerda', 'cuerdas'),
            determinant: (n) => `Determinante ${n}`,
            genus: (n) => `Género ${n}`,
            bridges: (n) => plural(n, 'puente', 'puentes'),
            colorings: (n) => (n > COLORS ? `Se colorean de ${n - COLORS} maneras` : 'No se colorean'),
            alternating: (value) => (value === 0 ? 'Alternantes' : 'No alternantes'),
            mirror: (value) => (value === 0 ? 'Iguales a su imagen en el espejo'
                : 'Distintos de su imagen en el espejo'),
            prime: (value) => ['Primos', 'Compuestos', 'Ni primo ni compuesto'][value],
        }),
        /** Los datos de una ficha abierta: nombre y valor. */
        details: ({entry, invariants, alexander, jones}) => [
            ['Cruces', String(entry.crossings)],
            ...(entry.components > 1 ? [
                ['Cuerdas', String(entry.components)],
                ['Número de enlace', invariants.linking.map(signed).join(', ')],
            ] : []),
            ...(entry.same ? [['En las tablas', entry.same]] : []),
            ...(entry.notation ? [['Notación de Conway', entry.notation.replaceAll('-', MINUS)]] : []),
            ['Polinomio de Alexander', alexander],
            ['Polinomio de Jones', jones],
            ['Determinante', String(invariants.determinant)],
            ['Género', String(invariants.genus)],
            ['Puentes', String(entry.bridges)],
            ...(entry.primes ? [['Primo', entry.primes === 1 ? 'Sí' : `No: es la suma de ${entry.primes}`]] : []),
            ['Se colorea con tres', coloringsText(invariants.colorings)],
            ['Alternante', invariants.alternating ? 'Sí' : 'No'],
            ['Igual a su espejo', invariants.mirrored ? 'Sí' : 'No'],
        ],
    }),
    /** Al final de un polinomio de Jones con potencias de s. */
    halfPowers: ', con s = √t',
    pause: 'Pausar',
    relax: 'Relajar',
    /** Al pasar por encima del botón: lo que hace, y su tecla. */
    relaxHint: (action) => `${action} (Espacio)`,
    intact: 'Sí',
    broken: 'No: la cuerda se atravesó',
    /** En lugar de `broken`, cuando se lo desató a propósito. */
    untangled: 'No: en 4D se desató',
});
