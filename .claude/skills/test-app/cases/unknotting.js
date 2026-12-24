/** El desafío de desanudar: los niveles, la cuenta, el círculo, y que las opciones vuelvan. */
export default async (p) => {
    const {session, view} = p.app, text = (id) => p.$(id).textContent, visible = (id) => p.$(id).checkVisibility();
    const levels = () => [...document.querySelectorAll('#unknotting-levels button')];
    const open = () => {
        p.$('topic-knots-tab').click();
        p.$('unknotting-open').click();
        p.frames(200);
    };
    /** Cambia el primer cruce de la pared más simple que se deje. */
    const change = () => {
        const {axis} = p.app.room.walls.reduce((a, b) => (
            a.diagram.crossings.length <= b.diagram.crossings.length ? a : b));
        for (const button of document.querySelectorAll('.crossing-button')) {
            const isOnWall = button.checkVisibility() && button.ariaLabel.endsWith(` ${'xyz'[axis]}`);
            if (isOnWall && !session.changing) button.click();
        }
        p.frames(80);
    };

    p.change('seifert', true);
    open();
    p.expect(visible('unknotting') && session.entry.id === 'trefoil' && view.changeCrossings && !view.seifert,
        'empieza');
    p.expect(text('unknotting-count') === '0 cambios' && text('unknotting-text').startsWith('Tocá un cruce'), 'dice');
    p.expect(levels().length === 10 && document.activeElement === levels()[0], 'los niveles');
    change();
    p.expect(text('knot-name') === 'Círculo' && text('unknotting-count') === '1 cambio', text('unknotting-count'));
    p.expect(text('unknotting-text').includes('con menos no se puede') && levels()[0].textContent === '3₁ ✓',
        'mínimo');
    p.expect(localStorage.getItem('nudario-unknotting') === '["trefoil"]', 'queda guardado');

    levels()[3].click();
    p.frames(200);
    change();
    p.expect(session.entry.symbol === '3₁' && text('unknotting-text').startsWith('Todavía está anudado'), 'falta');
    p.$('unknotting-again').click();
    p.frames(5);
    p.expect(session.entry.id === 'cinquefoil' && text('unknotting-count') === '0 cambios', 'otra vez');
    p.$('unknotting-next').click();
    p.expect(session.entry.id === 'stevedore' && levels()[4].getAttribute('aria-pressed') === 'true', 'siguiente');
    p.$('restart').click();
    p.expect(visible('unknotting'), 'reiniciar sigue en el desafío');

    // Uno cierra al otro, y vuelve lo de antes del primero
    p.$('topic-knots-tab').click();
    document.querySelector('#tours button').click();
    p.expect(!visible('unknotting') && visible('tour') && !view.changeCrossings, 'el recorrido lo cierra');
    open();
    p.expect(!visible('tour') && session.entry.id === 'figureEight', 'y al revés, en el primero sin resolver');
    p.load('hopf');
    p.expect(!visible('unknotting') && !view.changeCrossings && view.seifert, 'elegir otro nudo lo termina');
    p.change('seifert', false);
    open();
    change();
};
