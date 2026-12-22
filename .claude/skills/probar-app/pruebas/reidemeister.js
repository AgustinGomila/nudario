/** Movimientos de Reidemeister: carteles y cuentas mientras el círculo enredado se deshace. */
export default async (p) => {
    p.cargar('tangledCircle');
    p.cambiar('moves', true);
    const carteles = () => [...document.querySelectorAll('#move-labels span')].filter((s) => !s.hidden).map((s) => s.textContent);
    const cuentas = () => [1, 2, 3].map((tipo) => Number(p.$(`moves-${tipo}`).textContent));
    const vistos = [];
    for (let k = 0; k < 60; k++) {
        p.cuadros(2);
        vistos.push(...carteles());
    }
    p.exigir(vistos.every((t) => /^(R1 [+−]1|R2 [+−]2|R3)$/.test(t)), 'los carteles tienen su formato');
    p.exigir(cuentas().every((n) => n > 0), 'hay de los tres');
    const salida = {foto: p.foto(), cuentas: cuentas(), carteles: carteles()};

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
