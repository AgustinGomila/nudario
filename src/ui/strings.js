/** strings.js — Textos que arma el código. Los fijos están en cada página. */

import {subscript} from '../core/knots/digits.js';
import {MAX_CROSSINGS} from '../core/knots/drawing.js';
import {COMPLETE_CROSSINGS} from '../core/knots/identify.js';
import {COLORS} from '../core/topology/coloring.js';

/** El menos tipográfico: del ancho del +. */
export const MINUS = '−';

/**
 * Entero con su signo.
 * @param {number} n
 */
const signed = (n) => (n > 0 ? `+${n}` : String(n).replace('-', MINUS));

/**
 * Cantidad con su nombre.
 * @param {number} n
 * @param {string} one
 * @param {string} many
 */
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/**
 * Tres colores: el valor es la cantidad de coloreos, contando los de uno solo.
 * @param {number} count
 */
const coloringsText = (count) => (count > COLORS ? `Sí, de ${count - COLORS} maneras` : 'No');

/** Milímetros entre hebras: con menos, una impresora común las puede unir (es el ancho habitual de su boquilla). */
const PRINTABLE_GAP = 0.4;

/** @param {number} n */
const millimeters = (n) => `${n.toLocaleString('es', {maximumFractionDigits: 1})} mm`;

/**
 * «Trébol (3₁)». Los que no tienen nombre propio ya se llaman por su símbolo: «Nudo 8₅».
 * @param {import('../core/knots/encyclopedia.js').EncyclopediaEntry} entry
 */
function nameWithSymbol(entry) {
    const {name} = knotText(entry);
    return name.includes(entry.symbol) ? name : `${name} (${entry.symbol})`;
}

/**
 * Qué es una pieza de un dibujo.
 * @param {import('../core/knots/identify.js').Identity} piece
 */
function pieceText({components, entries, unlinked, certain}) {
    if (unlinked) return 'Sus polinomios son los de cuerdas sueltas: es probable que se puedan separar.';
    if (entries.length === 0) {
        return components > 1 ? 'Es un enlace que no está en la enciclopedia.'
            : `No es ningún nudo de hasta ${COMPLETE_CROSSINGS} cruces: necesita más.`;
    }
    if (entries[0].crossings === 0) return certain ? 'No está anudado: es un círculo.'
        : 'Parece un círculo sin anudar.';
    const names = entries.map(nameWithSymbol).join(' + ');
    const sum = entries.length > 1 ? ', atados uno a continuación del otro' : '';
    if (certain) return `Es este: ${names}${sum}.`;
    const same = components > 1 ? 'el mismo polinomio de Jones y número de enlace' : 'los mismos polinomios';
    return `Tiene ${same} que ${names}${sum}. Lo más probable es que sea ese, pero no es una prueba.`;
}

export const STRINGS = Object.freeze({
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
        tangledCircle: {
            name: 'Círculo enredado',
            note: 'Parece un nudo y no lo es. Con repulsión lejana se deshace solo.'
        },
    }),
    /** Por valor de Phase (app/knot-session.js). */
    phases: Object.freeze({
        relaxing: 'Relajando', settled: 'Acomodado', paused: 'En pausa', held: 'Frenado en un movimiento',
        four: 'Girando en 4D, sin relajarse', untangling: 'Desatándose en 4D', untangled: 'Desatado en 4D',
    }),
    steps: (n) => `${n.toLocaleString('es')} pasos`,
    /**
     * Etiqueta de una pared. `uncolored`: se pidió colorearla y no se puede. `signSum`: suma de los signos,
     * null si no se muestran; con `linked`, solo de los cruces entre cuerdas distintas.
     */
    wall: ({axis, crossings, uncolored, signSum, linked}) => [
        axis,
        plural(crossings, 'cruce', 'cruces'),
        ...(signSum === null ? [] : [`${linked ? 'entre cuerdas suman' : 'suman'} ${signed(signSum)}`]),
        ...(uncolored ? ['no se colorea'] : []),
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
        'color-along': 'Color a lo largo', 'auto-rotate': 'Girando', 'color-arcs': 'Tres colores', signs: 'Signos',
        moves: 'Movimientos', seifert: 'Superficie', four: 'Giro en 4D', untangle: 'Desatar en 4D',
    }),
    /** La ventana para dibujar, y lo que se sabe de un dibujo. */
    drawing: Object.freeze({
        name: 'Tu dibujo',
        empty: 'Dibujá la cuerda de un solo trazo: al soltar, se cierra sola. Cada trazo nuevo es otra cuerda.',
        rejected: `Ese trazo no se pudo agregar: suma más de ${MAX_CROSSINGS} cruces, o roza otra hebra sin cruzarla. `
            + 'Probá de nuevo.',
        tooClose: 'Hay hebras demasiado juntas para armarlo en 3D. Probá con un dibujo más abierto.',
        flip: (name) => `Cruce ${name}: cambiar cuál pasa por arriba`,
        /** @param {import('../core/knots/identify.js').Identity[]} pieces */
        identity: (pieces) => (pieces.length === 1 ? pieceText(pieces[0])
            : `Son ${pieces.length} piezas sueltas. ${pieces.map((piece, k) => `${k + 1}: ${pieceText(piece)}`)
                .join(' ')}`),
    }),
    /** La ventana para exportar. Todo en milímetros; `gap`: entre hebras. */
    export: Object.freeze({
        sizes: ({size, thickness, gap}) => [
            `El lado más largo mide ${size} mm, y la cuerda, ${millimeters(thickness)} de grosor.`,
            gap === Infinity ? '' : gap < 0 ? 'Hay hebras que se superponen: impresas salen pegadas.'
                : gap < PRINTABLE_GAP ? 'Hay hebras que casi se tocan: impresas pueden quedar pegadas.'
                    : `Entre hebras quedan al menos ${millimeters(gap)}.`,
            ...(gap < PRINTABLE_GAP ? ['Para separarlas, bajá el grosor o usá la repulsión cercana.'] : []),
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
                + 'sueltos. Los tres juntos no se separan.',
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
    }),
    tourStep: (step, total) => `${step} de ${total}`,
    tourNext: 'Siguiente',
    tourEnd: 'Terminar',
    turnOff: (name) => `Apagar: ${name}`,
    /** Por OverlayPage: el nombre de la página, para quien no la ve. */
    overlay: Object.freeze({enciclopedia: 'Enciclopedia de nudos y enlaces', teoria: 'La teoría detrás de los nudos'}),
    /** La página de teoría. */
    theory: Object.freeze({
        error: 'No se pudieron calcular los diagramas y las tablas. El texto está completo.',
        view: (crossings) => plural(crossings, 'cruce', 'cruces'),
        linkingColumns: Object.freeze(['Enlace', 'Cruces entre cuerdas', 'Número de enlace']),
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
    /** Nombre y nota en la app de uno que está solo en la enciclopedia. */
    unnamed: ({symbol, components, crossings}) => ({
        name: `${components > 1 ? 'Enlace' : 'Nudo'} ${symbol}`,
        note: `De la enciclopedia: ${plural(crossings, 'cruce', 'cruces')} como mínimo.`,
    }),
    encyclopedia: Object.freeze({
        error: 'No se pudo armar la enciclopedia: hace falta un navegador más nuevo.',
        /** Debajo del símbolo, en la ficha. */
        shortName: ({known, crossings}) => (known ? STRINGS.knots[known].name : crossings === 0 ? 'Círculo' : ''),
        title: (entry) => [entry.symbol, STRINGS.encyclopedia.shortName(entry)].filter(Boolean).join(' · '),
        count: (items) => {
            const links = items.filter(({entry}) => entry.components > 1).length, knots = items.length - links;
            return [knots && plural(knots, 'nudo', 'nudos'), links && plural(links, 'enlace', 'enlaces')]
                .filter(Boolean).join(' y ');
        },
        /** Por valor de Grouping (ui/encyclopedia-page.js): qué mide, y el título de cada grupo. */
        explanations: Object.freeze({
            crossings: 'La menor cantidad de cruces con que se lo puede dibujar. Es la clasificación clásica: el '
                + 'número grande del símbolo.',
            components: 'Cuántas cuerdas cerradas tiene. Con una sola es un nudo; con más, un enlace.',
            determinant: 'El valor absoluto del polinomio de Alexander en t = −1. En un nudo es siempre impar; en un '
                + 'enlace de estos, par.',
            genus: 'La cantidad de agujeros de la superficie más simple que tiene a la cuerda como borde. En un enlace '
                + 'depende del sentido de cada cuerda: acá, el que trae, y es la cota que da el polinomio de '
                + 'Alexander.',
            bridges: 'Mirándolo de costado, la cuerda sube y baja: es la menor cantidad de máximos que se puede '
                + 'lograr.',
            colorings: 'De cuántas maneras se pintan los arcos con más de un color, siguiendo la regla de los tres '
                + 'colores.',
            alternating: 'Si tiene un diagrama en que la cuerda pasa, una vez por arriba y una por abajo, siempre '
                + 'alternando. Los que no lo tienen recién aparecen con seis cruces en los enlaces, y con ocho en los '
                + 'nudos.',
            mirror: 'Si se lo puede llevar a su imagen en el espejo moviendo la cuerda, sin mirar en qué sentido se la '
                + 'recorre.',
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
        }),
        /** Los datos de una ficha abierta: nombre y valor. */
        details: ({entry, invariants, alexander, jones}) => [
            ['Cruces', String(entry.crossings)],
            ...(entry.components > 1 ? [
                ['Cuerdas', String(entry.components)],
                ['Número de enlace', invariants.linking.map(signed).join(', ')],
            ] : []),
            ['Notación de Conway', entry.notation.replaceAll('-', MINUS)],
            ['Polinomio de Alexander', alexander],
            ['Polinomio de Jones', jones],
            ['Determinante', String(invariants.determinant)],
            ['Género', String(invariants.genus)],
            ['Puentes', String(entry.bridges)],
            ['Se colorea con tres', coloringsText(invariants.colorings)],
            ['Alternante', invariants.alternating ? 'Sí' : 'No'],
            ['Igual a su espejo', invariants.mirrored ? 'Sí' : 'No'],
        ],
    }),
    pause: 'Pausar',
    relax: 'Relajar',
    intact: 'Sí',
    broken: 'No: la cuerda se atravesó',
    /** En lugar de `broken`, cuando se lo desató a propósito. */
    untangled: 'No: en 4D se desató',
});

/**
 * Nombre y nota de un nudo.
 * @param {NonNullable<ReturnType<typeof import('../core/knots/entries.js').findEntry>>} entry
 * @returns {{name: string, note: string}}
 */
export function knotText(entry) {
    if (entry.identity) return {name: STRINGS.drawing.name, note: STRINGS.drawing.identity(entry.identity)};
    return STRINGS.knots[entry.id] ?? STRINGS.knots[entry.known] ?? STRINGS.unnamed(entry);
}
