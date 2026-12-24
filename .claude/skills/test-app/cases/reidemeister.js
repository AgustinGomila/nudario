/** Movimientos de Reidemeister: carteles y cuentas mientras el círculo enredado se deshace. */
export default async (p) => {
    p.load('tangledCircle');
    p.change('moves', true);
    const labels = () => [...document.querySelectorAll('#move-labels > span')].filter((s) => !s.hidden)
        .map((s) => s.textContent);
    const beads = () => [1, 2, 3].map((type) => Number(p.$(`moves-${type}`).textContent));
    const seen = [];
    for (let k = 0; k < 60; k++) {
        p.frames(2);
        seen.push(...labels());
    }
    p.expect(seen.every((t) => /^(R1 [+−]1|R2 [+−]2|R3)$/.test(t)), 'los carteles tienen su formato');
    p.expect(beads().every((n) => n > 0), 'hay de los tres');
    const output = {snapshot: p.snapshot(), beads: beads(), labels: labels()};

    // Frenar: tras un movimiento, el nudo queda quieto un segundo (63 cuadros) y después sigue
    const {session} = p.app, total = () => beads().reduce((a, b) => a + b);
    p.expect(!p.$('hold-moves').disabled, 'con los movimientos activos se puede frenar');
    p.change('hold-moves', true);
    p.load('tangledCircle');
    p.frames(1);   // la cuenta vuelve a cero al redibujar
    for (let k = 0; k < 200 && total() === 0; k++) p.frames(1);
    const {steps} = session;
    p.frames(50);
    p.expect(total() > 0 && session.steps === steps, 'frena al detectar un movimiento');
    p.expect(p.$('phase').textContent === 'Frenado en un movimiento', 'lo dice el estado');
    p.expect(labels().length > 0, 'el cartel sigue a la vista mientras está frenado');
    session.grab(0, [30, 0, 0]);
    p.frames(1);
    p.expect(session.steps > steps, 'tirar de la cuerda no se frena');
    session.release();
    p.load('tangledCircle');
    p.frames(1);
    p.expect(session.steps > 0, 'al reiniciar no queda frenado');
    p.frames(400);
    const slow = session.steps;
    p.change('hold-moves', false);
    p.load('tangledCircle');
    p.frames(401);
    p.expect(slow > 0 && slow < session.steps, 'frenado avanza menos, pero avanza');

    p.press(' ');
    p.frames(120);
    p.expect(labels().length === 0, 'quieto, los carteles se apagan');
    const before = beads().join();
    p.app.camera.rotate(Math.PI, 0);
    p.frames(5);
    p.expect(beads().join() === before, 'dar vuelta la vista no cuenta');
    p.app.camera.rotate(-Math.PI, 0);
    p.press(' ');
    p.frames(25);
    return output;
};
