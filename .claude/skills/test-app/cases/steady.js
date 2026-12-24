/** Tirar con fuerza: la habitación y la cámara no se mueven, la cuerda no se estira, y vuelve sin saltos. */
export default async (p) => {
    const {session, camera, room} = p.app, output = {};
    p.$('topic-motion-tab').click();
    p.load('trefoil');
    p.frames(200);
    const place = () => [room.halfSize, camera.distance], before = place(), length = session.knot.length();
    const still = (when) => p.expect(place().every((v, i) => Math.abs(v - before[i]) < 1e-6), `el lugar: ${when}`);
    const same = (when) => p.expect(Math.abs(session.knot.length() / length - 1) < 0.03,
        `el largo ${when}: ${session.knot.length() / length}`);
    const {x, y} = camera.project([...session.knot.positions.subarray(0, 3)]);
    p.pointer('pointerdown', x, y);
    for (let k = 1; k <= 30; k++) {
        p.pointer('pointermove', x + 0.6 * k / 30, y + 0.5 * k / 30);
        p.frames(2);
        still('tirando');
        same('tirando');
    }
    p.frames(40);
    p.expect(session.knot.positions.every((v) => Math.abs(v) < room.halfSize), 'no pasa de las paredes');
    output.pulling = p.snapshot();
    p.pointer('pointerup', x + 0.6, y + 0.5);
    p.pointer('pointermove', -0.95, -0.9);
    const far = () => Math.hypot(...session.knot.middle);
    for (let k = 0, last = far(); k < 120; k++) {
        p.frames(1);
        p.expect(last - far() < 2, 'vuelve de a poco');
        last = far();
        still('al soltar');
    }
    p.expect(far() < 0.01 && session.measure().intact, 'llega al centro, y es el mismo nudo');
    same('al final');
    output.loose = p.snapshot();
    return output;
};
