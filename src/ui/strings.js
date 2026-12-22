/** strings.js — Textos que arma el código. Los fijos están en index.html. */

/** Entero con su signo; el menos es el tipográfico. */
const signed = (n) => (n > 0 ? `+${n}` : String(n).replace('-', '−'));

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
    phases: Object.freeze({relaxing: 'Relajando', settled: 'Acomodado', paused: 'En pausa'}),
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
    /** Uno por par de cuerdas; un nudo no tiene. */
    linking: (numbers) => (numbers.length ? numbers.map(signed).join(', ') : '—'),
    /** Cuenta todos los coloreos; los tres de un solo color existen siempre. */
    colorings: (count) => (count > 3 ? `Sí, de ${count - 3} maneras` : 'No'),
    pause: 'Pausar',
    relax: 'Relajar',
    intact: 'Sí',
    broken: 'No: la cuerda se atravesó',
});
