/** Quitar una cuerda: los botones de color, las demás que se sueltan, y volver a empezar. */
export default async (p) => {
    const {session} = p.app, buttons = () => [...document.querySelectorAll('.rope-button')]
        .filter((button) => button.checkVisibility());
    const text = (id) => p.$(id).textContent, color = (button) => getComputedStyle(button).backgroundColor;
    p.load('trefoil');
    p.frames(5);
    p.expect(!p.$('ropes').checkVisibility(), 'un nudo tiene una sola');
    p.load('borromean');
    p.frames(100);
    p.expect(buttons().length === 3, 'una por cuerda');
    const colors = buttons().map(color);
    p.expect(new Set(colors).size === 3, 'cada una con su color');
    buttons()[0].click();
    p.frames(2);
    p.expect(text('phase') === 'Separándose' && buttons().length === 2, text('phase'));
    p.expect(buttons().map(color).join() === colors.slice(1).join(), 'las demás conservan el suyo');
    p.frames(300);
    p.expect(text('knot-name') === 'Cuerdas sueltas', text('knot-name'));
    p.expect(text('knot-note').includes('Anillos borromeos') && text('phase') !== 'Separándose', text('knot-note'));
    buttons()[0].click();
    p.frames(2);
    p.expect(text('knot-name') === 'Círculo' && !p.$('ropes').checkVisibility(), 'queda una');
    p.$('restart').click();
    p.frames(2);
    p.expect(session.entry.id === 'borromean' && buttons().length === 3, 'Reiniciar las trae de vuelta');
    p.change('four', true);
    p.frames(2);
    p.expect(!p.$('ropes').checkVisibility(), 'en 4D no');
    p.change('four', false);

    // En el recorrido se puede probar sin que termine
    p.$('topic-knots-tab').click();
    document.querySelectorAll('#tours button')[2].click();
    p.$('tour-next').click();
    p.$('tour-next').click();
    p.frames(50);
    buttons()[1].click();
    p.frames(5);
    p.expect(p.$('tour').checkVisibility() && session.ropes.length === 2, 'sigue el recorrido');
    p.$('tour-close').click();

    p.load('brunnianChain');
    p.frames(100);
    p.expect(new Set(buttons().map(color)).size === 4, 'cuatro colores');
};
