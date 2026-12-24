/** Tirar con fuerza: la habitación y la cámara no se mueven, la cuerda no se estira, y vuelve sin saltos. */
export default async (p) => {
    const {session, camera, room} = p.app, salida = {};
    p.$('topic-motion-tab').click();
    p.cargar('trefoil');
    p.cuadros(200);
    const lugar = () => [room.halfSize, camera.distance], antes = lugar(), largo = session.knot.length();
    const quieto = (cuando) => p.exigir(lugar().every((v, i) => Math.abs(v - antes[i]) < 1e-6), `el lugar: ${cuando}`);
    const mismo = (cuando) => p.exigir(Math.abs(session.knot.length() / largo - 1) < 0.03,
        `el largo ${cuando}: ${session.knot.length() / largo}`);
    const {x, y} = camera.project([...session.knot.positions.subarray(0, 3)]);
    p.puntero('pointerdown', x, y);
    for (let k = 1; k <= 30; k++) {
        p.puntero('pointermove', x + 0.6 * k / 30, y + 0.5 * k / 30);
        p.cuadros(2);
        quieto('tirando');
        mismo('tirando');
    }
    p.cuadros(40);
    p.exigir(session.knot.positions.every((v) => Math.abs(v) < room.halfSize), 'no pasa de las paredes');
    salida.tirando = p.foto();
    p.puntero('pointerup', x + 0.6, y + 0.5);
    p.puntero('pointermove', -0.95, -0.9);
    const lejos = () => Math.hypot(...session.knot.middle);
    for (let k = 0, ultimo = lejos(); k < 120; k++) {
        p.cuadros(1);
        p.exigir(ultimo - lejos() < 2, 'vuelve de a poco');
        ultimo = lejos();
        quieto('al soltar');
    }
    p.exigir(lejos() < 0.01 && session.measure().intact, 'llega al centro, y es el mismo nudo');
    mismo('al final');
    salida.suelto = p.foto();
    return salida;
};
