/** Intensidad de la repulsión, inercia y ondas: qué hacen, cómo se apagan, y que un recorrido las devuelve. */
export default async (p) => {
    const {session, view} = p.app, output = {};
    const mide = () => session.knot.length();
    p.load('trefoil');
    p.frames(400);
    p.expect(session.phase === 'settled', 'se acomoda');
    const length = mide();

    p.change('repulsion-strength', 4);
    p.frames(2);
    p.expect(session.phase === 'relaxing', 'al cambiar la intensidad vuelve a moverse');
    p.frames(400);
    p.expect(Math.abs(mide() / length - 1) < 0.02 && session.phase === 'settled',
        'con más repulsión no se estira, y se acomoda');
    p.change('repulsion-strength', 1);
    p.change('inertia', 0.98);
    p.frames(400);
    p.expect(Math.abs(mide() / length - 1) < 0.02, 'vuelve a medir lo mismo');

    p.expect(p.$('wave-amplitude').disabled && p.$('wave-single').disabled, 'sin ondas no hay amplitud que elegir');
    p.change('wave', true);
    p.frames(300);
    p.expect(!p.$('wave-amplitude').disabled && session.phase === 'relaxing', 'con ondas no se queda quieto');
    p.expect(session.measure().intact, 'y sigue siendo el mismo');
    output.pulse = p.snapshot();
    const label = () => [...document.querySelectorAll('#layers .chip')].find((e) => e.textContent === 'Ondas');
    p.expect(!label().hidden, 'tiene su etiqueta');

    // Un recorrido las deja como al comienzo, y al terminar vuelven
    document.querySelectorAll('#tours button')[1].click();
    p.frames(2);
    p.expect(!view.waving && view.inertia === 0.9 && p.$('inertia').valueAsNumber === 0.9, 'el recorrido las acomoda');
    p.$('tour-close').click();
    p.frames(2);
    p.expect(view.waving && view.inertia === 0.98 && p.$('inertia').valueAsNumber === 0.98, 'y vuelven');
    label().click();
    p.frames(2);
    p.expect(!view.waving && label().hidden, 'se apaga desde la etiqueta');
    p.$('topic-motion-tab').click();
    p.load('trefoil');
    p.frames(300);
    return output;
};
