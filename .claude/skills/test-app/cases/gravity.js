/** Gravedad: el nudo cae al piso que se ve, cuelga de un punto fijo, y sin gravedad vuelve al centro. */
export default async (p) => {
    const {session, camera, room, view} = p.app, output = {};
    const heights = () => session.knot.positions.filter((_, a) => a % 3 === 1);
    const place = (vertex) => [...session.knot.positions.subarray(3 * vertex, 3 * vertex + 3)];
    const resting = () => Math.abs(Math.min(...heights()) - (view.radius - room.halfSize)) < 0.05;
    p.$('topic-motion-tab').click();
    p.expect(p.$('gravity-strength').disabled, 'sin gravedad no hay fuerza que elegir');
    p.load('figureEight');
    p.frames(60);
    const size = room.halfSize, far = camera.distance;
    p.change('gravity', true);
    p.expect(!p.$('gravity-strength').disabled, 'con gravedad, sí');
    p.frames(250);
    p.expect(resting() && session.measure().intact, 'está en el piso, y es el mismo nudo');
    output.fallen = p.snapshot();

    // Sin paredes queda el piso
    p.change('walls', false);
    p.frames(2);
    p.expect(room.walls.length === 1 && room.walls[0].axis === 1, 'solo el piso');
    output.noWalls = p.snapshot();
    p.change('walls', true);

    // Levantarlo de un punto y dejarlo colgado
    p.change('pinning', true);
    const {x, y} = camera.project([...session.knot.positions.subarray(0, 3)]);
    p.pointer('pointerdown', x, y);
    for (let k = 1; k <= 20; k++) {
        p.pointer('pointermove', x * (1 - k / 20), y + (0.45 - y) * k / 20);
        p.frames(5);
    }
    p.pointer('pointerup', 0, 0.45);
    p.expect(session.pins.size === 1, 'queda fijo');
    p.pointer('pointermove', -0.95, -0.9);
    p.frames(200);
    const [fixed] = session.pins, pin = place(fixed);
    p.expect(Math.max(...heights()) - heights()[fixed] < 1, 'cuelga de ahí');
    p.expect(session.knot.positions.every((v) => Math.abs(v) < room.halfSize), 'adentro de la habitación');
    output.hanging = p.snapshot();
    p.change('gravity', false);
    p.frames(60);
    p.change('gravity', true);
    p.frames(200);
    p.expect(place(fixed).join() === pin.join(), 'el punto fijo no se mueve al prender ni al apagar la gravedad');

    p.expect(Math.abs(room.halfSize - size) < 1e-9 && Math.abs(camera.distance - far) < 1e-6,
        'la habitación y la cámara no cambiaron nunca');

    p.change('four', true);
    p.frames(5);
    p.expect(session.floor === null, 'en 4D no hay piso');
    p.change('four', false);
    p.change('pinning', false);
    p.frames(200);
    p.expect(resting(), 'al volver cae otra vez');
    const below = session.knot.middle[1];
    p.change('gravity', false);
    p.frames(2);
    p.expect(session.knot.middle[1] < 0.7 * below, 'sube de a poco');
    p.frames(150);
    p.expect(session.knot.middle.every((v) => Math.abs(v) < 1e-6), 'sin gravedad flota en el centro');
    return output;
};
