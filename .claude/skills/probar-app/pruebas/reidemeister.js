/** Movimientos de Reidemeister: carteles y cuentas mientras el círculo enredado se deshace. */
export default async (p) => {
    p.cargar('tangledCircle');
    p.cambiar('moves', true);
    const carteles = () => [...document.querySelectorAll('#move-labels > span')].filter((s) => !s.hidden)
        .map((s) => s.textContent);
    const cuentas = () => [1, 2, 3].map((tipo) => Number(p.$(`moves-${tipo}`).textContent));
    const vistos = [];
    for (let k = 0; k < 60; k++) {
        p.cuadros(2);
        vistos.push(...carteles());
    }
    p.exigir(vistos.every((t) => /^(R1 [+−]1|R2 [+−]2|R3)$/.test(t)), 'los carteles tienen su formato');
    p.exigir(cuentas().every((n) => n > 0), 'hay de los tres');
    const salida = {foto: p.foto(), cuentas: cuentas(), carteles: carteles()};

    // Frenar: tras un movimiento, el nudo queda quieto un segundo (63 cuadros) y después sigue
    const {session} = p.app, total = () => cuentas().reduce((a, b) => a + b);
    p.exigir(!p.$('hold-moves').disabled, 'con los movimientos activos se puede frenar');
    p.cambiar('hold-moves', true);
    p.cargar('tangledCircle');
    p.cuadros(1);   // la cuenta vuelve a cero al redibujar
    for (let k = 0; k < 200 && total() === 0; k++) p.cuadros(1);
    const {steps} = session;
    p.cuadros(50);
    p.exigir(total() > 0 && session.steps === steps, 'frena al detectar un movimiento');
    p.exigir(p.$('phase').textContent === 'Frenado en un movimiento', 'lo dice el estado');
    p.exigir(carteles().length > 0, 'el cartel sigue a la vista mientras está frenado');
    session.grab(0, [30, 0, 0]);
    p.cuadros(1);
    p.exigir(session.steps > steps, 'tirar de la cuerda no se frena');
    session.release();
    p.cargar('tangledCircle');
    p.cuadros(1);
    p.exigir(session.steps > 0, 'al reiniciar no queda frenado');
    p.cuadros(400);
    const lento = session.steps;
    p.cambiar('hold-moves', false);
    p.cargar('tangledCircle');
    p.cuadros(401);
    p.exigir(lento > 0 && lento < session.steps, 'frenado avanza menos, pero avanza');

    p.tecla(' ');
    p.cuadros(120);
    p.exigir(carteles().length === 0, 'quieto, los carteles se apagan');
    const antes = cuentas().join();
    p.app.camera.rotate(Math.PI, 0);
    p.cuadros(5);
    p.exigir(cuentas().join() === antes, 'dar vuelta la vista no cuenta');
    p.app.camera.rotate(-Math.PI, 0);
    p.tecla(' ');
    p.cuadros(25);
    return salida;
};
