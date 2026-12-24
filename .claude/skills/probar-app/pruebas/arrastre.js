/** Tirar de la cuerda y girar la vista con el mouse, pausar y reiniciar con el teclado. */
export default async (p) => {
    const {session, camera} = p.app, salida = {};
    p.cargar('figureEight');
    p.cuadros(60);

    const lejos = session.knot.positions, {x, y} = camera.project([lejos[0], lejos[1], lejos[2]]);
    p.puntero('pointerdown', x, y);
    p.exigir(session.grabbedVertex !== null, 'el puntero agarra la cuerda');
    for (let k = 1; k <= 30; k++) {
        p.puntero('pointermove', x + 0.03 * k, y + 0.02 * k);
        p.cuadros(2);
    }
    salida.tirando = p.foto();
    p.puntero('pointerup', x + 0.9, y + 0.6);
    p.exigir(session.grabbedVertex === null, 'al soltar queda libre');
    p.exigir(session.measure().intact, 'el tirón no rompe el nudo');

    const {yaw} = camera;
    p.puntero('pointerdown', -0.97, -0.6);
    p.puntero('pointermove', -0.6, -0.6);
    p.puntero('pointerup', -0.6, -0.6);
    p.exigir(camera.yaw !== yaw, 'arrastrar el fondo gira la vista');
    salida.girado = p.foto();

    const antes = session.knot.positions.slice(), vista = camera.yaw;
    p.puntero('pointerdown', x, y, {altKey: true});
    p.exigir(session.grabbedVertex === null, 'con Alt no se tira de la cuerda');
    p.puntero('pointermove', x + 0.3, y, {altKey: true});
    p.puntero('pointerup', x + 0.3, y, {altKey: true});
    p.exigir(camera.yaw === vista, 'con Alt la vista queda quieta');
    p.exigir(session.knot.positions.some((v, i) => Math.abs(v - antes[i]) > 1), 'con Alt gira el nudo');
    salida.nudoGirado = p.foto();

    // Que termine de volver al centro: si no, se corre además de girar
    for (let k = 0; session.gliding && k < 200; k++) p.cuadros(1);
    const quieta = camera.yaw, previas = session.knot.positions.slice();
    p.tecla(' ');
    p.cambiar('auto-rotate', true);
    p.cuadros(30);
    const eje = (c) => session.knot.positions[c], enY = eje(1);
    document.querySelector('input[name="rotation-axis"][value="x"]').click();
    const enX = eje(0);
    p.cuadros(30);
    p.exigir(Math.abs(eje(0) - enX) < 1e-9 && Math.abs(eje(1) - enY) > 1e-3, 'gira sobre el eje elegido');
    p.cambiar('auto-rotate', false);
    p.exigir(camera.yaw === quieta && session.knot.positions.some((v, i) => Math.abs(v - previas[i]) > 0.5),
        'girar solo mueve el nudo, no la vista');
    const {steps} = session;
    p.cuadros(10);
    p.exigir(session.steps === steps, 'en pausa no avanza');
    p.tecla('r');
    p.exigir(session.steps === 0, 'R reinicia');
    salida.reiniciado = p.foto();
    return salida;
};
