/** Bienvenida y recorridos: cada paso deja a la vista lo que cuenta su texto. */
export const withWelcome = true;

export default async (p) => {
    const {averageCrossings} = await import('/src/core/geometry/average-crossings.js');
    const visible = (id) => p.$(id).checkVisibility();
    const text = (id) => p.$(id).textContent, {session, view} = p.app;
    const walls = () => [...document.querySelectorAll('#wall-labels > span')].filter((s) => !s.hidden)
        .map((s) => s.textContent);
    const step = (id) => {
        p.$(id).click();
        p.frames(40);
        p.expect(document.documentElement.scrollHeight <= innerHeight, 'entra en la pantalla');
    };
    const tour = (n) => {
        p.$('topic-knots-tab').click();
        document.querySelectorAll('#tours button')[n].click();
        p.frames(40);
    };
    const next = () => step('tour-next');

    p.frames(5);
    p.expect(visible('welcome') && !visible('tour'), 'la primera vez hay bienvenida');
    const canvas = p.app.renderer.canvas.getBoundingClientRect();
    p.expect(p.$('welcome').getBoundingClientRect().top >= canvas.bottom && canvas.height > 300, 'no tapa el nudo');
    // Empieza con cosas prendidas y en pausa: el recorrido las acomoda
    for (const id of ['four', 'seifert', 'auto-rotate']) p.change(id, true);
    p.change('walls', false);
    session.relaxing = false;
    step('welcome-tour');
    p.expect(!visible('welcome') && localStorage.getItem('nudario-welcome') === 'seen',
        'empezar un recorrido la cierra');

    // El trébol
    p.expect(text('tour-count') === '1 de 4' && session.entry.id === 'trefoil', 'primer paso');
    p.expect(!session.four && session.relaxing && view.walls && !view.seifert && !view.autoRotate, 'todo en su lugar');
    p.expect(p.$('tour-previous').disabled && !visible('tour-more') && document.activeElement === p.$('tour-next'),
        'sus botones');
    const {steps} = session;
    next();
    p.expect(view.moves && visible('moves-1') && session.steps > steps, 'los movimientos, sin recargar el nudo');
    next();
    p.expect(view.colorArcs && !view.moves && walls().every((t) => !t.includes('no se colorea')),
        'el trébol se colorea');
    next();
    p.expect(session.entry.id === 'tangledCircle' && walls().length
        && walls().every((t) => t.includes('no se colorea')),
        'el círculo enredado no');
    p.expect(visible('tour-more') && p.$('tour-more').getAttribute('href') === 'theory.html#colors',
        'lleva a la teoría');
    step('tour-previous');
    p.expect(session.entry.id === 'trefoil' && session.relaxing, 'se puede volver');
    next();
    next();
    p.expect(!visible('tour'), 'se termina');
    p.expect(view.seifert && view.autoRotate && !view.walls && !view.colorArcs && !view.moves && !session.relaxing
        && !session.four && session.entry.id === 'tangledCircle', 'las opciones vuelven a como estaban');
    p.expect(p.$('seifert').checked && p.$('auto-rotate').checked && !p.$('walls').checked, 'y los controles lo dicen');

    // El círculo: en pausa sigue enredado, y con repulsión lejana se abre
    tour(1);
    p.expect(text('measure-polynomial') === '1' && !session.relaxing, 'el polinomio del círculo es 1');
    next();
    p.frames(800);
    p.expect(walls().some((t) => t.includes('· 0 cruces')), 'se abre');
    next();
    p.expect(session.repulsion === 'near' && document.querySelector('input[value="near"]').checked,
        'vuelve la repulsión cercana');
    p.expect(text('measure-polynomial') !== '1', 'el del ocho no');

    // Lo que se cambia a mano en el medio queda, y empezar otro no pierde lo de antes del primero
    p.change('seifert', true);
    p.change('seifert', false);
    p.change('radius', 0.6);
    document.querySelector('input[name="repulsion"][value="far"]').click();

    // Los anillos
    tour(2);
    p.expect(new Set(walls().map((t) => t.split('suman ')[1])).size === 1 && !walls()[0].endsWith(' 0'),
        'suman lo mismo');
    next();
    p.expect(walls().every((t) => t.endsWith('suman 0')), 'el de Whitehead suma cero');
    next();
    p.expect(text('measure-linking') === '0, 0, 0', 'ningún par enganchado');

    // En 4D
    tour(3);
    next();
    p.expect(session.four && session.fourAngle > 0, 'gira en 4D');
    next();
    p.expect(!session.four && session.untangler, 'se desata');
    p.frames(1500);
    p.expect(session.phase === 'untangled', 'del todo');
    step('tour-previous');
    p.expect(session.four && !session.untangler, 'y se puede volver');

    // Elegir otro nudo lo termina; reiniciar el mismo, no
    p.$('restart').click();
    p.expect(visible('tour'), 'reiniciar sigue en el recorrido');
    document.querySelectorAll('#catalog button')[4].click();
    p.expect(!visible('tour'), 'elegir otro nudo lo termina');
    p.expect(!view.seifert && view.radius === 0.6 && session.repulsion === 'far' && view.autoRotate && !view.walls,
        'queda lo elegido a mano, y vuelve lo demás');

    // Terminarlo mientras se desata: vuelve a ser el nudo
    tour(3);
    next();
    next();
    p.expect(session.untangler, 'se está desatando');
    p.$('tour-close').click();
    p.frames(2);
    p.expect(!session.untangler && !session.four && !p.$('untangle').checked, 'al cerrarlo se apaga');

    // Cambiar cruces y quitar una cuerda: el nudo pasa a ser otro, y el recorrido sigue
    tour(4);
    p.frames(160);
    const changeUntil = (symbol) => {
        const onZ = () => [...document.querySelectorAll('.crossing-button')]
            .filter((button) => button.checkVisibility() && button.ariaLabel.endsWith(' z'));
        const howMany = onZ().length;
        for (let k = 0; k < howMany && !session.changing; k++) onZ()[k].click();
        p.frames(160);
        p.expect(session.entry.symbol === symbol && visible('tour'), `queda ${session.entry.symbol}`);
        return howMany;
    };
    p.expect(changeUntil('0₁') === 3, 'el trébol tiene tres cruces en la pared z');
    next();
    p.frames(160);
    p.expect(session.entry.id === 'cinquefoil' && view.changeCrossings, 'sigue con el cinquefoil');
    p.expect(changeUntil('3₁') === 5, 'con uno queda el trébol');
    next();
    p.expect(session.knot.components.length === 4 && !view.changeCrossings, 'la cadena');
    document.querySelector('.rope-button').click();
    // Los pasos por cuadro dependen de la máquina: se espera el resultado, hasta el tope de tests/brunnian.test.js
    while (text('knot-name') !== 'Cuerdas sueltas' && session.steps < 4000) p.frames(20);
    p.expect(text('knot-name') === 'Cuerdas sueltas' && visible('tour'),
        `${text('knot-name')}, ${session.steps} pasos`);
    next();
    p.expect(!visible('tour'), 'y termina');

    // Sacudir: el círculo se suelta, el trébol no; y los pulsos elegidos antes vuelven
    const pulses = () => ['amplitude', 'length', 'period', 'pulses'].map((n) => p.$(`wave-${n}`).valueAsNumber).join();
    const before = pulses();
    tour(5);
    p.expect(view.waving && pulses() === '2,30,100,2' && session.entry.id === 'tangledCircle', `pulsos ${pulses()}`);
    const crossings = () => averageCrossings(session.knot), tangled = crossings();
    while (session.steps < 3000) p.frames(20);
    p.expect(crossings() < tangled / 2, `se afloja: ${tangled} → ${crossings()}`);
    next();
    p.expect(session.repulsion === 'far' && session.steps >= 3000, 'sigue desde donde estaba, con la lejana');
    while (crossings() > 2 && session.steps < 8000) p.frames(20);
    p.expect(crossings() <= 2, `se abre: ${crossings()}`);
    next();
    p.frames(300);
    p.expect(session.entry.id === 'trefoil' && session.repulsion === 'near' && session.measure().intact,
        'el trébol sigue atado');
    next();
    p.frames(300);
    p.expect(pulses() === '3,40,20,1' && session.measure().intact, 'vibra, y sigue atado');
    [...document.querySelectorAll('#layers .chip')].find((e) => e.textContent === 'Pulsos').click();
    p.frames(2);
    p.expect(!view.waving && visible('tour'), 'se apagan, y el recorrido sigue');
    next();
    p.expect(!visible('tour') && !view.waving && pulses() === before, 'y vuelven los de antes');
};
