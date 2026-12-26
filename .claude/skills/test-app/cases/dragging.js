/** Tirar de la cuerda y girar la vista con el mouse, pausar y reiniciar con el teclado. */
export default async (p) => {
    const {session, camera} = p.app, output = {};
    p.load('figureEight');
    p.frames(60);

    const far = session.knot.positions, {x, y} = camera.project([far[0], far[1], far[2]]);
    p.pointer('pointerdown', x, y);
    p.expect(session.grabbedVertex !== null, 'el puntero agarra la cuerda');
    for (let k = 1; k <= 30; k++) {
        p.pointer('pointermove', x + 0.03 * k, y + 0.02 * k);
        p.frames(2);
    }
    output.pulling = p.snapshot();
    p.pointer('pointerup', x + 0.9, y + 0.6);
    p.expect(session.grabbedVertex === null, 'al soltar queda libre');
    p.expect(session.measure().intact, 'el tirón no rompe el nudo');

    const {yaw} = camera;
    p.pointer('pointerdown', -0.97, -0.6);
    p.pointer('pointermove', -0.6, -0.6);
    p.pointer('pointerup', -0.6, -0.6);
    p.expect(camera.yaw !== yaw, 'arrastrar el fondo gira la vista');
    output.turned = p.snapshot();

    const before = session.knot.positions.slice(), view = camera.yaw;
    p.pointer('pointerdown', x, y, {altKey: true});
    p.expect(session.grabbedVertex === null, 'con Alt no se tira de la cuerda');
    p.pointer('pointermove', x + 0.3, y, {altKey: true});
    p.pointer('pointerup', x + 0.3, y, {altKey: true});
    p.expect(camera.yaw === view, 'con Alt la vista queda quieta');
    p.expect(session.knot.positions.some((v, i) => Math.abs(v - before[i]) > 1), 'con Alt gira el nudo');
    output.turnedKnot = p.snapshot();

    // Que termine de volver al centro: si no, se corre además de girar
    for (let k = 0; session.gliding && k < 200; k++) p.frames(1);
    const still = camera.yaw, previous = session.knot.positions.slice();
    p.press(' ');
    p.change('auto-rotate', true);
    p.frames(30);
    const axis = (c) => session.knot.positions[c], onY = axis(1);
    p.choose('rotation-axis', 'x');
    p.choose('rotation-axis', 'y');
    const onX = axis(0);
    p.frames(30);
    p.expect(Math.abs(axis(0) - onX) < 1e-9 && Math.abs(axis(1) - onY) > 1e-3, 'gira sobre el eje elegido');
    p.choose('rotation-axis', 'x');
    p.expect(p.app.view.rotationAxis === 'x' && document.querySelector('[name="rotation-axis"][value="x"]').checked,
        'siempre queda un eje');
    p.choose('rotation-axis', 'z');
    const diagonal = axis(0) + axis(2), [apart, height] = [axis(0) - axis(2), axis(1)];
    p.frames(30);
    p.expect(p.app.view.rotationAxis === 'xz' && Math.abs(axis(0) + axis(2) - diagonal) < 1e-9
        && Math.hypot(axis(0) - axis(2) - apart, axis(1) - height) > 1e-3, 'con dos ejes, sobre su diagonal');
    p.change('tumbling', true);
    const along = axis(0) + axis(2);
    p.frames(60);
    p.expect(Math.abs(axis(0) + axis(2) - along) > 1e-3, 'a los tumbos, el eje también se mueve');
    p.change('auto-rotate', false);
    p.expect(camera.yaw === still && session.knot.positions.some((v, i) => Math.abs(v - previous[i]) > 0.5),
        'girar solo mueve el nudo, no la vista');
    const {steps} = session;
    p.frames(10);
    p.expect(session.steps === steps, 'en pausa no avanza');
    p.press('r');
    p.expect(session.steps === 0, 'R reinicia');
    output.restarted = p.snapshot();
    return output;
};
