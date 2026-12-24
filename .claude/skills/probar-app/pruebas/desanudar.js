/** El desafío de desanudar: los niveles, la cuenta, el círculo, y que las opciones vuelvan. */
export default async (p) => {
    const {session, view} = p.app, texto = (id) => p.$(id).textContent, visible = (id) => p.$(id).checkVisibility();
    const niveles = () => [...document.querySelectorAll('#unknotting-levels button')];
    const abrir = () => {
        p.$('topic-knots-tab').click();
        p.$('unknotting-open').click();
        p.cuadros(200);
    };
    /** Cambia el primer cruce de la pared más simple que se deje. */
    const cambiar = () => {
        const {axis} = p.app.room.walls.reduce((a, b) => (
            a.diagram.crossings.length <= b.diagram.crossings.length ? a : b));
        for (const boton of document.querySelectorAll('.crossing-button')) {
            const esDeEsa = boton.checkVisibility() && boton.ariaLabel.endsWith(` ${'xyz'[axis]}`);
            if (esDeEsa && !session.changing) boton.click();
        }
        p.cuadros(80);
    };

    p.cambiar('seifert', true);
    abrir();
    p.exigir(visible('unknotting') && session.entry.id === 'trefoil' && view.changeCrossings && !view.seifert,
        'empieza');
    p.exigir(texto('unknotting-count') === '0 cambios' && texto('unknotting-text').startsWith('Tocá un cruce'), 'dice');
    p.exigir(niveles().length === 10 && document.activeElement === niveles()[0], 'los niveles');
    cambiar();
    p.exigir(texto('knot-name') === 'Círculo' && texto('unknotting-count') === '1 cambio', texto('unknotting-count'));
    p.exigir(texto('unknotting-text').includes('con menos no se puede') && niveles()[0].textContent === '3₁ ✓',
        'mínimo');
    p.exigir(localStorage.getItem('nudario-unknotting') === '["trefoil"]', 'queda guardado');

    niveles()[3].click();
    p.cuadros(200);
    cambiar();
    p.exigir(session.entry.symbol === '3₁' && texto('unknotting-text').startsWith('Todavía está anudado'), 'falta');
    p.$('unknotting-again').click();
    p.cuadros(5);
    p.exigir(session.entry.id === 'cinquefoil' && texto('unknotting-count') === '0 cambios', 'otra vez');
    p.$('unknotting-next').click();
    p.exigir(session.entry.id === 'stevedore' && niveles()[4].getAttribute('aria-pressed') === 'true', 'siguiente');
    p.$('restart').click();
    p.exigir(visible('unknotting'), 'reiniciar sigue en el desafío');

    // Uno cierra al otro, y vuelve lo de antes del primero
    p.$('topic-knots-tab').click();
    document.querySelector('#tours button').click();
    p.exigir(!visible('unknotting') && visible('tour') && !view.changeCrossings, 'el recorrido lo cierra');
    abrir();
    p.exigir(!visible('tour') && session.entry.id === 'figureEight', 'y al revés, en el primero sin resolver');
    p.cargar('hopf');
    p.exigir(!visible('unknotting') && !view.changeCrossings && view.seifert, 'elegir otro nudo lo termina');
    p.cambiar('seifert', false);
    abrir();
    cambiar();
};
