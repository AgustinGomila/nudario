/** Cambiar cruces desde las paredes: los botones, la hebra que pasa, el nombre nuevo, y volver al del comienzo. */
export default async (p) => {
    const {session, view} = p.app;
    const buttons = () => [...document.querySelectorAll('.crossing-button')].filter((e) => e.checkVisibility());
    p.$('topic-diagrams-tab').click();
    p.load('trefoil');
    p.frames(200);
    p.expect(buttons().length === 0, 'sin pedirlo no hay botones');
    p.change('change-crossings', true);
    p.frames(2);
    const crossings = p.app.room.walls.reduce((total, {diagram}) => total + diagram.crossings.length, 0);
    p.expect(buttons().length > 0 && buttons().length <= crossings, `un botón por cruce: ${buttons().length}`);

    const wall = p.app.room.walls.reduce((a, b) => (a.diagram.crossings.length <= b.diagram.crossings.length ? a : b));
    const candidates = () => buttons().filter((e) => e.ariaLabel.endsWith(` ${'xyz'[wall.axis]}`));
    p.expect(candidates().length === 3, `tres en la pared más simple: ${candidates().length}`);
    // Con el puntero vale el cruce más cercano, aunque el botón de arriba sea otro
    const foreign = buttons().find((e) => !candidates().includes(e)), [first] = candidates();
    const {left, top, width, height} = first.getBoundingClientRect(), {changeCrossing} = session;
    let chosen = null;
    session.changeCrossing = (address, crossing) => {
        chosen = crossing;
        return false;
    };
    foreign.dispatchEvent(new MouseEvent('click', {
        detail: 1, clientX: left + width / 2, clientY: top + height / 2, bubbles: true,
    }));
    session.changeCrossing = changeCrossing;
    p.expect(wall.diagram.crossings.some(({over}) => over === chosen?.over), 'toca el que está bajo el puntero');
    p.frames(1);
    p.expect(p.$('keys-hint').textContent.startsWith('Acá no hay lugar'), 'si no se puede, lo dice');
    for (let k = 0; k < 3 && !session.changing; k++) candidates()[k].click();
    p.expect(session.changing, 'la hebra empieza a pasar');
    p.frames(10);
    p.expect(p.$('phase').textContent === 'Cambiando un cruce' && buttons().length === 0, p.$('phase').textContent);
    p.frames(60);
    p.expect(p.$('knot-name').textContent === 'Círculo', `queda: ${p.$('knot-name').textContent}`);
    p.expect(p.$('knot-note').textContent.includes('Trébol') && location.hash.startsWith('#drawing-'), location.hash);
    p.expect(session.measure().polynomial.join() === '1', 'los datos son los del círculo');

    p.load('cinquefoil');
    p.frames(200);
    for (const button of buttons()) if (!session.changing) button.click();
    p.frames(80);
    p.expect(session.entry.changes.count === 1, 'otro nudo, otra cuenta');
    p.$('restart').click();
    p.frames(2);
    p.expect(p.$('knot-name').textContent === 'Cinco cruces' || session.entry.id === 'cinquefoil', 'Reiniciar vuelve');
    p.change('walls', false);
    p.frames(2);
    p.expect(buttons().length === 0 && view.changeCrossings, 'sin paredes no hay cruces que tocar');
    p.change('walls', true);
    p.load('figureEight');
    p.frames(150);
    return {};
};
