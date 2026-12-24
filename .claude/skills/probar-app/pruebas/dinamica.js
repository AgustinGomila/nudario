/** Intensidad de la repulsión, inercia y pulsos: qué hacen, cómo se apagan, y que un recorrido las devuelve. */
export default async (p) => {
    const {session, view} = p.app, salida = {};
    const mide = () => session.knot.length();
    p.cargar('trefoil');
    p.cuadros(400);
    p.exigir(session.phase === 'settled', 'se acomoda');
    const largo = mide();

    p.cambiar('repulsion-strength', 4);
    p.cuadros(2);
    p.exigir(session.phase === 'relaxing', 'al cambiar la intensidad vuelve a moverse');
    p.cuadros(400);
    p.exigir(Math.abs(mide() / largo - 1) < 0.02 && session.phase === 'settled',
        'con más repulsión no se estira, y se acomoda');
    p.cambiar('repulsion-strength', 1);
    p.cambiar('inertia', 0.98);
    p.cuadros(400);
    p.exigir(Math.abs(mide() / largo - 1) < 0.02, 'vuelve a medir lo mismo');

    p.exigir(p.$('wave-amplitude').disabled, 'sin pulsos no hay amplitud que elegir');
    p.cambiar('wave', true);
    p.cuadros(300);
    p.exigir(!p.$('wave-amplitude').disabled && session.phase === 'relaxing', 'con pulsos no se queda quieto');
    p.exigir(session.measure().intact, 'y sigue siendo el mismo');
    salida.pulso = p.foto();
    const etiqueta = () => [...document.querySelectorAll('#layers .chip')].find((e) => e.textContent === 'Pulsos');
    p.exigir(!etiqueta().hidden, 'tiene su etiqueta');

    // Un recorrido las deja como al comienzo, y al terminar vuelven
    document.querySelectorAll('#tours button')[1].click();
    p.cuadros(2);
    p.exigir(!view.waving && view.inertia === 0.9 && p.$('inertia').valueAsNumber === 0.9, 'el recorrido las acomoda');
    p.$('tour-close').click();
    p.cuadros(2);
    p.exigir(view.waving && view.inertia === 0.98 && p.$('inertia').valueAsNumber === 0.98, 'y vuelven');
    etiqueta().click();
    p.cuadros(2);
    p.exigir(!view.waving && etiqueta().hidden, 'se apaga desde la etiqueta');
    p.$('topic-motion-tab').click();
    p.cargar('trefoil');
    p.cuadros(300);
    return salida;
};
