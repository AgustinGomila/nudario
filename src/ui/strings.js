/** strings.js — Textos que arma el código. Los fijos están en index.html y teoria.html. */

import {COLORS} from '../core/topology/coloring.js';

/** El menos tipográfico: del ancho del +. */
export const MINUS = '−';

/**
 * Entero con su signo.
 * @param {number} n
 */
const signed = (n) => (n > 0 ? `+${n}` : String(n).replace('-', MINUS));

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
    phases: Object.freeze({relaxing: 'Relajando', settled: 'Acomodado', paused: 'En pausa', held: 'Frenado en un movimiento',
        four: 'Girando en 4D, sin relajarse', untangling: 'Desatándose en 4D', untangled: 'Desatado en 4D'}),
    steps: (n) => `${n.toLocaleString('es')} pasos`,
    /**
     * Etiqueta de una pared. `uncolored`: se pidió colorearla y no se puede. `signSum`: suma de los signos,
     * null si no se muestran; con `linked`, solo de los cruces entre cuerdas distintas.
     */
    wall: ({axis, crossings, uncolored, signSum, linked}) => [
        axis,
        `${crossings} ${crossings === 1 ? 'cruce' : 'cruces'}`,
        ...(signSum === null ? [] : [`${linked ? 'entre cuerdas suman' : 'suman'} ${signed(signSum)}`]),
        ...(uncolored ? ['no se colorea'] : []),
    ].join(' · '),
    /** Movimiento de Reidemeister, con los cruces que suma o quita. */
    move: (type, change) => (change === 0 ? `R${type}` : `R${type} ${signed(change)}`),
    /** Forma de la superficie de Seifert. `minimum`: el menor género posible según el polinomio; null si no dice nada. */
    surface: ({pieces, genus}, minimum) => {
        if (pieces > 1) return `Ahora: ${pieces} piezas separadas, con género ${genus} en total.`;
        if (genus === minimum) return `Ahora: género ${genus}, el menor posible.`;
        return `Ahora: género ${genus}.${minimum === null ? '' : ` Ninguna puede tener menos de ${minimum}.`}`;
    },
    /** Uno por par de cuerdas; un nudo no tiene. */
    linking: (numbers) => (numbers.length ? numbers.map(signed).join(', ') : '—'),
    /** Cuenta todos los coloreos; los tres de un solo color existen siempre. */
    colorings: (count) => (count > COLORS ? `Sí, de ${count - COLORS} maneras` : 'No'),
    /** La ventana del polinomio paso a paso. Los cruces se nombran con letras y los arcos con números. */
    alexander: Object.freeze({
        arcs: (arcs, crossings) => (crossings === 0
            ? 'Visto así, no hay ningún cruce: el diagrama es un solo arco.'
            : `Visto así tiene ${crossings} ${crossings === 1 ? 'cruce' : 'cruces'}. La hebra de abajo se corta en cada `
            + `uno, y quedan ${arcs} ${arcs === 1 ? 'arco' : 'arcos'}: cada arco va de un corte al siguiente.`),
        unknowns: 'A cada arco se le asigna una incógnita: x₁, x₂… Cada cruce va a dar una ecuación entre los tres '
            + 'arcos que se tocan ahí.',
        manyCrossings: Object.freeze({
            from: 10,
            text: 'Son muchos cruces. Si dejás que el nudo se relaje y volvés a abrir esta ventana, van a ser menos.',
        }),
        /** La ecuación de un cruce, por ArcRole: lo que une cada término con el anterior y lo que multiplica al arco. */
        equation: Object.freeze({
            over: {join: ' ', factor: '(1 − t) '}, right: {join: ' + ', factor: 't '}, left: {join: ' − ', factor: ''}, end: ' = 0',
        }),
        emptyCell: '·',
        noCrossings: 'Sin cruces no hay ecuaciones.',
        unknown: (arc) => `x${[...String(arc)].map((d) => '₀₁₂₃₄₅₆₇₈₉'[d]).join('')}`,
        rule: 'Parate sobre el arco de arriba, mirando hacia donde va su flecha. Ese arco lleva 1 − t, el que queda a la '
            + 'derecha lleva t, y el de la izquierda, −1.',
        repeated: 'Acá un mismo arco aparece dos veces: en la matriz, sus términos se suman.',
        matrix: 'Con una fila por cruce y una columna por arco, las ecuaciones forman una matriz.',
        struck: 'Cada fila suma cero, así que el determinante de la matriz entera es siempre 0 y no dice nada. Por eso se '
            + 'tachan una fila y una columna. Cualquiera sirve: acá, las últimas.',
        determinant: (size) => `El determinante de lo que queda, de ${size} × ${size}:`,
        emptyDeterminant: 'Al tachar una fila y una columna no queda nada. El determinante de una matriz vacía es 1:',
        factor: 'Elegir otra fila, otra columna u otro lado para mirar solo puede cambiarle el signo o multiplicarlo por '
            + 'una potencia de t. Sin eso, queda el polinomio de Alexander:',
        zero: 'El polinomio de Alexander es 0. Pasa, por ejemplo, cuando las cuerdas se pueden separar.',
        views: 'La misma cuenta desde los tres ejes. Cambian los cruces y el determinante; el polinomio, no.',
        viewColumns: Object.freeze(['Desde', 'Cruces', 'Determinante', 'Polinomio']),
        colors: (value) => `Con t = −1 el polinomio vale ${value}, sin contar el signo: es el dato «Determinante». Y cada `
            + 'ecuación pasa a decir que el doble del arco de arriba es la suma de los otros dos, que es la regla de los '
            + `tres colores. Por eso un nudo se colorea justo cuando ese número es múltiplo de 3: este ${value % COLORS ? 'no' : 'sí'}.`,
        limits: 'Si dos nudos tienen polinomios distintos, son distintos. Al revés no vale: hay nudos distintos con el '
            + 'mismo polinomio.',
    }),
    /** La página de teoría. */
    theory: Object.freeze({
        error: 'No se pudieron calcular los diagramas y las tablas. El texto está completo.',
        view: (crossings) => `${crossings} cruces`,
        linkingColumns: Object.freeze(['Enlace', 'Cruces entre cuerdas', 'Número de enlace']),
        catalogColumns: Object.freeze(['Nudo', 'Símbolo', 'Polinomio', 'Determinante', 'Se colorea con tres', 'Género mínimo']),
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
                const rest = missing ? left : solvable ? 'Probá otra combinación.' : 'En este nudo, con más de un color no se puede.';
                return `No se cumple en ${where}: hay dos colores justos. ${rest}`;
            }
            if (missing) return left;
            return single ? 'Se cumple, pero con un solo color siempre se puede. Probá usar más.'
                : '¡Se cumple, y con más de un color! Entonces no se puede deshacer.';
        },
    }),
    pause: 'Pausar',
    relax: 'Relajar',
    intact: 'Sí',
    broken: 'No: la cuerda se atravesó',
    /** En lugar de `broken`, cuando se lo desató a propósito. */
    untangled: 'No: en 4D se desató',
});
