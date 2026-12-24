/** Giro en 4D: a mano, solo, con superficie y movimientos, y vuelta al nudo. */
export default async (p) => {
    const {ropeCenter} = await import('/src/core/geometry/curves.js');
    const {session} = p.app;
    p.load('trefoil');
    p.frames(150);
    p.expect(p.$('four-angle').disabled, 'fuera de 4D no hay ángulo');
    p.change('seifert', true);
    p.change('four', true);
    p.frames(1);
    p.change('four-angle', 150);
    p.frames(30);
    p.expect(!p.$('four-play').checked && p.$('four-angle').value === '150', 'mover el ángulo a mano lo frena');
    p.expect(p.$('measure-intact').textContent === 'Sí', 'sigue siendo el mismo');
    p.expect(p.$('phase').textContent.startsWith('Girando en 4D') && p.$('relax-toggle').disabled, 'lo dice el estado');
    const output = {snapshot: p.snapshot()};

    p.change('seifert', false);
    p.change('moves', true);
    p.change('four-play', true);
    p.frames(120);   // al entrar se acomoda una vez al tamaño de toda la vuelta
    const side = p.app.room.halfSize;
    const {steps} = session;
    const center = () => {
        const {positions: q, next} = session.knot;
        return ropeCenter(q, next);
    };
    const initial = center();
    let shifted = 0;
    for (let k = 0; k < 120; k++) {
        p.frames(1);
        shifted = Math.max(shifted, Math.hypot(...center().map((v, c) => v - initial[c])));
    }
    p.expect(shifted < 1e-6, 'el centro del nudo no se mueve');
    p.expect(Math.abs(p.app.room.halfSize / side - 1) < 0.01, 'la habitación no cambia de tamaño durante la vuelta');
    p.expect(session.fourAngle > 3 && session.steps === steps, 'avanza solo, sin relajarse');
    p.expect([1, 2, 3].some((t) => Number(p.$(`moves-${t}`).textContent) > 0), 'las paredes marcan movimientos');
    p.change('four', false);
    p.frames(1);
    p.expect(session.knot === session.restingKnot && !p.$('relax-toggle').disabled, 'vuelve al nudo que se relaja');
    p.change('four', true);
    p.load('hopf');
    p.frames(1);
    p.expect(!p.$('four').checked, 'otro nudo empieza fuera de 4D');
    return output;
};
