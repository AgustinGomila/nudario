/** Gravedad: el nudo cae al piso que se ve, cuelga de un punto fijo, y sin gravedad vuelve al centro. */
export default async (p) => {
    const {session, camera, room, view} = p.app, salida = {};
    const alturas = () => session.knot.positions.filter((_, a) => a % 3 === 1);
    const lugar = (vertice) => [...session.knot.positions.subarray(3 * vertice, 3 * vertice + 3)];
    const apoyado = () => Math.abs(Math.min(...alturas()) - (view.radius - room.halfSize)) < 0.05;
    p.$('topic-motion-tab').click();
    p.exigir(p.$('gravity-strength').disabled, 'sin gravedad no hay fuerza que elegir');
    p.cargar('figureEight');
    p.cuadros(60);
    const tamano = room.halfSize, lejos = camera.distance;
    p.cambiar('gravity', true);
    p.exigir(!p.$('gravity-strength').disabled, 'con gravedad, sí');
    p.cuadros(250);
    p.exigir(apoyado() && session.measure().intact, 'está en el piso, y es el mismo nudo');
    salida.caido = p.foto();

    // Sin paredes queda el piso
    p.cambiar('walls', false);
    p.cuadros(2);
    p.exigir(room.walls.length === 1 && room.walls[0].axis === 1, 'solo el piso');
    salida.sinParedes = p.foto();
    p.cambiar('walls', true);

    // Levantarlo de un punto y dejarlo colgado
    p.cambiar('pinning', true);
    const {x, y} = camera.project([...session.knot.positions.subarray(0, 3)]);
    p.puntero('pointerdown', x, y);
    for (let k = 1; k <= 20; k++) {
        p.puntero('pointermove', x * (1 - k / 20), y + (0.45 - y) * k / 20);
        p.cuadros(5);
    }
    p.puntero('pointerup', 0, 0.45);
    p.exigir(session.pins.size === 1, 'queda fijo');
    p.puntero('pointermove', -0.95, -0.9);
    p.cuadros(200);
    const [fijo] = session.pins, clavo = lugar(fijo);
    p.exigir(Math.max(...alturas()) - alturas()[fijo] < 1, 'cuelga de ahí');
    p.exigir(session.knot.positions.every((v) => Math.abs(v) < room.halfSize), 'adentro de la habitación');
    salida.colgado = p.foto();
    p.cambiar('gravity', false);
    p.cuadros(60);
    p.cambiar('gravity', true);
    p.cuadros(200);
    p.exigir(lugar(fijo).join() === clavo.join(), 'el punto fijo no se mueve al prender ni al apagar la gravedad');

    p.exigir(Math.abs(room.halfSize - tamano) < 1e-9 && Math.abs(camera.distance - lejos) < 1e-6,
        'la habitación y la cámara no cambiaron nunca');

    p.cambiar('four', true);
    p.cuadros(5);
    p.exigir(session.floor === null, 'en 4D no hay piso');
    p.cambiar('four', false);
    p.cambiar('pinning', false);
    p.cuadros(200);
    p.exigir(apoyado(), 'al volver cae otra vez');
    const abajo = session.knot.middle[1];
    p.cambiar('gravity', false);
    p.cuadros(2);
    p.exigir(session.knot.middle[1] < 0.7 * abajo, 'sube de a poco');
    p.cuadros(150);
    p.exigir(session.knot.middle.every((v) => Math.abs(v) < 1e-6), 'sin gravedad flota en el centro');
    return salida;
};
