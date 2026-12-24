/** Fijar puntos con el puntero y con el teclado: soltar fija, tocar libera, y apagar la opción libera todos. */
export default async (p) => {
    const {session, camera} = p.app, lienzo = p.app.renderer.canvas;
    const lugar = (vertice) => camera.project([...session.knot.positions.subarray(3 * vertice, 3 * vertice + 3)]);
    const tocar = ({x, y}) => {
        p.puntero('pointerdown', x, y);
        p.cuadros(2);
        p.puntero('pointerup', x, y);
    };
    const llevar = ({x, y}, dx, dy) => {
        p.puntero('pointerdown', x, y);
        for (let k = 1; k <= 20; k++) {
            p.puntero('pointermove', x + dx * k / 20, y + dy * k / 20);
            p.cuadros(4);
        }
        p.puntero('pointerup', x + dx, y + dy);
        p.cuadros(2);
    };
    p.cargar('figureEight');
    p.cuadros(80);
    llevar(lugar(0), 0.1, 0.1);
    p.exigir(session.pins.size === 0, 'sin la opción no fija');

    p.$('topic-motion-tab').click();
    p.cambiar('pinning', true);
    llevar(lugar(0), 0.25, 0.3);
    p.exigir(session.pins.size === 1, 'al soltar queda fijo');
    const [fijo] = session.pins, antes = session.knot.positions.slice(3 * fijo, 3 * fijo + 3);
    llevar(lugar((fijo + 70) % session.knot.vertexCount), -0.3, -0.3);
    p.exigir(session.pins.size === 2, 'y otro');
    p.exigir(antes.every((v, c) => v === session.knot.positions[3 * fijo + c]), 'el primero no se movió');
    p.exigir(session.measure().intact, 'es el mismo nudo');
    p.cuadros(60);
    const salida = {fijos: p.foto()};

    tocar(lugar(fijo));
    p.exigir(session.pins.size === 1 && !session.pins.has(fijo), 'tocarlo lo libera');

    // Con el teclado: Enter la toma, las flechas la llevan, Enter la suelta y la fija. Escape no la fija
    const tecla = (key) => {
        lienzo.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true}));
        p.cuadros(10);
    };
    lienzo.focus();
    const previos = session.pins.size;
    for (const key of ['Enter', 'ArrowUp', 'ArrowUp', 'Escape']) tecla(key);
    p.exigir(session.pins.size === previos, 'Escape la suelta');
    for (const key of ['Enter', 'ArrowUp', 'ArrowUp', 'Enter']) tecla(key);
    p.exigir(session.pins.size === previos + 1, 'Enter la fija');

    p.cambiar('pinning', false);
    p.cuadros(2);
    p.exigir(session.pins.size === 0, 'al apagarla se liberan');
    p.cambiar('pinning', true);
    tocar(lugar(20));
    p.$('restart').click();
    p.exigir(session.pins.size === 0, 'Reiniciar empieza sin ninguno');
    p.cambiar('pinning', false);
    return salida;
};
