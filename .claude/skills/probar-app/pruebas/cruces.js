/** Cambiar cruces desde las paredes: los botones, la hebra que pasa, el nombre nuevo, y volver al del comienzo. */
export default async (p) => {
    const {session, view} = p.app;
    const botones = () => [...document.querySelectorAll('.crossing-button')].filter((e) => e.checkVisibility());
    p.$('topic-diagrams-tab').click();
    p.cargar('trefoil');
    p.cuadros(200);
    p.exigir(botones().length === 0, 'sin pedirlo no hay botones');
    p.cambiar('change-crossings', true);
    p.cuadros(2);
    const cruces = p.app.room.walls.reduce((total, {diagram}) => total + diagram.crossings.length, 0);
    p.exigir(botones().length > 0 && botones().length <= cruces, `un botón por cruce: ${botones().length}`);

    const pared = p.app.room.walls.reduce((a, b) => (a.diagram.crossings.length <= b.diagram.crossings.length ? a : b));
    const elegidos = () => botones().filter((e) => e.ariaLabel.endsWith(` ${'xyz'[pared.axis]}`));
    p.exigir(elegidos().length === 3, `tres en la pared más simple: ${elegidos().length}`);
    // Con el puntero vale el cruce más cercano, aunque el botón de arriba sea otro
    const ajeno = botones().find((e) => !elegidos().includes(e)), [primero] = elegidos();
    const {left, top, width, height} = primero.getBoundingClientRect(), {changeCrossing} = session;
    let elegido = null;
    session.changeCrossing = (direccion, cruce) => {
        elegido = cruce;
        return false;
    };
    ajeno.dispatchEvent(new MouseEvent('click', {
        detail: 1, clientX: left + width / 2, clientY: top + height / 2, bubbles: true,
    }));
    session.changeCrossing = changeCrossing;
    p.exigir(pared.diagram.crossings.some(({over}) => over === elegido?.over), 'toca el que está bajo el puntero');
    p.cuadros(1);
    p.exigir(p.$('keys-hint').textContent.startsWith('Acá no hay lugar'), 'si no se puede, lo dice');
    for (let k = 0; k < 3 && !session.changing; k++) elegidos()[k].click();
    p.exigir(session.changing, 'la hebra empieza a pasar');
    p.cuadros(10);
    p.exigir(p.$('phase').textContent === 'Cambiando un cruce' && botones().length === 0, p.$('phase').textContent);
    p.cuadros(60);
    p.exigir(p.$('knot-name').textContent === 'Círculo', `queda: ${p.$('knot-name').textContent}`);
    p.exigir(p.$('knot-note').textContent.includes('Trébol') && location.hash.startsWith('#dibujo-'), location.hash);
    p.exigir(session.measure().polynomial.join() === '1', 'los datos son los del círculo');

    p.cargar('cinquefoil');
    p.cuadros(200);
    for (const boton of botones()) if (!session.changing) boton.click();
    p.cuadros(80);
    p.exigir(session.entry.changes.count === 1, 'otro nudo, otra cuenta');
    p.$('restart').click();
    p.cuadros(2);
    p.exigir(p.$('knot-name').textContent === 'Cinco cruces' || session.entry.id === 'cinquefoil', 'Reiniciar vuelve');
    p.cambiar('walls', false);
    p.cuadros(2);
    p.exigir(botones().length === 0 && view.changeCrossings, 'sin paredes no hay cruces que tocar');
    p.cambiar('walls', true);
    p.cargar('figureEight');
    p.cuadros(150);
    return {};
};
