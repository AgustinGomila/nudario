/** Quitar una cuerda: los botones de color, las demás que se sueltan, y volver a empezar. */
export default async (p) => {
    const {session} = p.app, botones = () => [...document.querySelectorAll('.rope-button')]
        .filter((boton) => boton.checkVisibility());
    const texto = (id) => p.$(id).textContent, color = (boton) => getComputedStyle(boton).backgroundColor;
    p.cargar('trefoil');
    p.cuadros(5);
    p.exigir(!p.$('ropes').checkVisibility(), 'un nudo tiene una sola');
    p.cargar('borromean');
    p.cuadros(100);
    p.exigir(botones().length === 3, 'una por cuerda');
    const colores = botones().map(color);
    p.exigir(new Set(colores).size === 3, 'cada una con su color');
    botones()[0].click();
    p.cuadros(2);
    p.exigir(texto('phase') === 'Separándose' && botones().length === 2, texto('phase'));
    p.exigir(botones().map(color).join() === colores.slice(1).join(), 'las demás conservan el suyo');
    p.cuadros(300);
    p.exigir(texto('knot-name') === 'Cuerdas sueltas', texto('knot-name'));
    p.exigir(texto('knot-note').includes('Anillos borromeos') && texto('phase') !== 'Separándose', texto('knot-note'));
    botones()[0].click();
    p.cuadros(2);
    p.exigir(texto('knot-name') === 'Círculo' && !p.$('ropes').checkVisibility(), 'queda una');
    p.$('restart').click();
    p.cuadros(2);
    p.exigir(session.entry.id === 'borromean' && botones().length === 3, 'Reiniciar las trae de vuelta');
    p.cambiar('four', true);
    p.cuadros(2);
    p.exigir(!p.$('ropes').checkVisibility(), 'en 4D no');
    p.cambiar('four', false);

    // En el recorrido se puede probar sin que termine
    p.$('topic-knots-tab').click();
    document.querySelectorAll('#tours button')[2].click();
    p.$('tour-next').click();
    p.$('tour-next').click();
    p.cuadros(50);
    botones()[1].click();
    p.cuadros(5);
    p.exigir(p.$('tour').checkVisibility() && session.ropes.length === 2, 'sigue el recorrido');
    p.$('tour-close').click();

    p.cargar('brunnianChain');
    p.cuadros(100);
    p.exigir(new Set(botones().map(color)).size === 4, 'cuatro colores');
};
