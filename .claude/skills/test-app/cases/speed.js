/** Velocidad del giro común y del giro en 4D: arrancan suaves y llegan mucho más rápido. */
export default async (p) => {
    const {session} = p.app, output = {};
    const progress = (read, frames = 30) => {
        const before = read();
        p.frames(frames);
        return read() - before;
    };
    p.load('trefoil');
    p.frames(150);
    p.expect(p.$('four-speed').disabled && p.$('rotation-speed').disabled, 'sin girar no hay velocidad que elegir');

    p.change('auto-rotate', true);
    let turned = 0;
    const rotate = session.rotate.bind(session);
    session.rotate = (axis, angle) => {
        turned += angle;
        rotate(axis, angle);
    };
    const slowTurn = progress(() => turned);
    p.change('rotation-speed', p.$('rotation-speed').max);
    const fastTurn = progress(() => turned);
    p.expect(Math.abs(fastTurn / slowTurn - 16) < 0.5, 'el giro común llega a 16 veces la velocidad inicial');
    delete session.rotate;
    p.change('auto-rotate', false);
    p.expect(p.$('rotation-speed').disabled, 'al dejar de girar se deshabilita');

    p.change('four', true);
    const fourSlow = progress(() => session.fourAngle);
    p.change('four-speed', p.$('four-speed').max);
    const fourFast = progress(() => session.fourAngle);
    p.expect(Math.abs(fourFast / fourSlow - 8) < 0.5, 'el 4D llega a 8 veces la velocidad inicial');
    output.controls = ['four-speed', 'rotation-speed'].map((id) => p.$(id).value).join(' ');
    return output;
};
