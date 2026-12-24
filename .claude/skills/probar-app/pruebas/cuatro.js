/** Giro en 4D: a mano, solo, con superficie y movimientos, y vuelta al nudo. */
export default async (p) => {
    const {ropeCenter} = await import('/src/core/geometry/curves.js');
    const {session} = p.app;
    p.cargar('trefoil');
    p.cuadros(150);
    p.exigir(p.$('four-angle').disabled, 'fuera de 4D no hay ángulo');
    p.cambiar('seifert', true);
    p.cambiar('four', true);
    p.cuadros(1);
    p.cambiar('four-angle', 150);
    p.cuadros(30);
    p.exigir(!p.$('four-play').checked && p.$('four-angle').value === '150', 'mover el ángulo a mano lo frena');
    p.exigir(p.$('measure-intact').textContent === 'Sí', 'sigue siendo el mismo');
    p.exigir(p.$('phase').textContent.startsWith('Girando en 4D') && p.$('relax-toggle').disabled, 'lo dice el estado');
    const salida = {foto: p.foto()};

    p.cambiar('seifert', false);
    p.cambiar('moves', true);
    p.cambiar('four-play', true);
    p.cuadros(120);   // al entrar se acomoda una vez al tamaño de toda la vuelta
    const lado = p.app.room.halfSize;
    const {steps} = session;
    const centro = () => {
        const {positions: q, next} = session.knot;
        return ropeCenter(q, next);
    };
    const inicial = centro();
    let corrido = 0;
    for (let k = 0; k < 120; k++) {
        p.cuadros(1);
        corrido = Math.max(corrido, Math.hypot(...centro().map((v, c) => v - inicial[c])));
    }
    p.exigir(corrido < 1e-6, 'el centro del nudo no se mueve');
    p.exigir(Math.abs(p.app.room.halfSize / lado - 1) < 0.01, 'la habitación no cambia de tamaño durante la vuelta');
    p.exigir(session.fourAngle > 3 && session.steps === steps, 'avanza solo, sin relajarse');
    p.exigir([1, 2, 3].some((t) => Number(p.$(`moves-${t}`).textContent) > 0), 'las paredes marcan movimientos');
    p.cambiar('four', false);
    p.cuadros(1);
    p.exigir(session.knot === session.restingKnot && !p.$('relax-toggle').disabled, 'vuelve al nudo que se relaja');
    p.cambiar('four', true);
    p.cargar('hopf');
    p.cuadros(1);
    p.exigir(!p.$('four').checked, 'otro nudo empieza fuera de 4D');
    return salida;
};
