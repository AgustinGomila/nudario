/** Bienvenida y recorridos: cada paso deja a la vista lo que cuenta su texto. */
export const conBienvenida = true;

export default async (p) => {
    const visible = (id) => p.$(id).checkVisibility();
    const texto = (id) => p.$(id).textContent, {session, view} = p.app;
    const paredes = () => [...document.querySelectorAll('#wall-labels > span')].filter((s) => !s.hidden)
        .map((s) => s.textContent);
    const paso = (id) => {
        p.$(id).click();
        p.cuadros(40);
        p.exigir(document.documentElement.scrollHeight <= innerHeight, 'entra en la pantalla');
    };
    const recorrido = (n) => {
        p.$('topic-knots-tab').click();
        document.querySelectorAll('#tours button')[n].click();
        p.cuadros(40);
    };
    const siguiente = () => paso('tour-next');

    p.cuadros(5);
    p.exigir(visible('welcome') && !visible('tour'), 'la primera vez hay bienvenida');
    const lienzo = p.app.renderer.canvas.getBoundingClientRect();
    p.exigir(p.$('welcome').getBoundingClientRect().top >= lienzo.bottom && lienzo.height > 300, 'no tapa el nudo');
    // Empieza con cosas prendidas y en pausa: el recorrido las acomoda
    for (const id of ['four', 'seifert', 'auto-rotate']) p.cambiar(id, true);
    p.cambiar('walls', false);
    session.relaxing = false;
    paso('welcome-tour');
    p.exigir(!visible('welcome') && localStorage.getItem('nudario-welcome') === 'seen',
        'empezar un recorrido la cierra');

    // El trébol
    p.exigir(texto('tour-count') === '1 de 4' && session.entry.id === 'trefoil', 'primer paso');
    p.exigir(!session.four && session.relaxing && view.walls && !view.seifert && !view.autoRotate, 'todo en su lugar');
    p.exigir(p.$('tour-previous').disabled && !visible('tour-more') && document.activeElement === p.$('tour-next'),
        'sus botones');
    const {steps} = session;
    siguiente();
    p.exigir(view.moves && visible('moves-1') && session.steps > steps, 'los movimientos, sin recargar el nudo');
    siguiente();
    p.exigir(view.colorArcs && !view.moves && paredes().every((t) => !t.includes('no se colorea')),
        'el trébol se colorea');
    siguiente();
    p.exigir(session.entry.id === 'tangledCircle' && paredes().length
        && paredes().every((t) => t.includes('no se colorea')),
        'el círculo enredado no');
    p.exigir(visible('tour-more') && p.$('tour-more').getAttribute('href') === 'teoria.html#colores',
        'lleva a la teoría');
    paso('tour-previous');
    p.exigir(session.entry.id === 'trefoil' && session.relaxing, 'se puede volver');
    siguiente();
    siguiente();
    p.exigir(!visible('tour'), 'se termina');
    p.exigir(view.seifert && view.autoRotate && !view.walls && !view.colorArcs && !view.moves && !session.relaxing
        && !session.four && session.entry.id === 'tangledCircle', 'las opciones vuelven a como estaban');
    p.exigir(p.$('seifert').checked && p.$('auto-rotate').checked && !p.$('walls').checked, 'y los controles lo dicen');

    // El círculo: en pausa sigue enredado, y con repulsión lejana se abre
    recorrido(1);
    p.exigir(texto('measure-polynomial') === '1' && !session.relaxing, 'el polinomio del círculo es 1');
    siguiente();
    p.cuadros(800);
    p.exigir(paredes().some((t) => t.includes('· 0 cruces')), 'se abre');
    siguiente();
    p.exigir(session.repulsion === 'near' && document.querySelector('input[value="near"]').checked,
        'vuelve la repulsión cercana');
    p.exigir(texto('measure-polynomial') !== '1', 'el del ocho no');

    // Lo que se cambia a mano en el medio queda, y empezar otro no pierde lo de antes del primero
    p.cambiar('seifert', true);
    p.cambiar('seifert', false);
    p.cambiar('radius', 0.6);
    document.querySelector('input[name="repulsion"][value="far"]').click();

    // Los anillos
    recorrido(2);
    p.exigir(new Set(paredes().map((t) => t.split('suman ')[1])).size === 1 && !paredes()[0].endsWith(' 0'),
        'suman lo mismo');
    siguiente();
    p.exigir(paredes().every((t) => t.endsWith('suman 0')), 'el de Whitehead suma cero');
    siguiente();
    p.exigir(texto('measure-linking') === '0, 0, 0', 'ningún par enganchado');

    // En 4D
    recorrido(3);
    siguiente();
    p.exigir(session.four && session.fourAngle > 0, 'gira en 4D');
    siguiente();
    p.exigir(!session.four && session.untangler, 'se desata');
    p.cuadros(1500);
    p.exigir(session.phase === 'untangled', 'del todo');
    paso('tour-previous');
    p.exigir(session.four && !session.untangler, 'y se puede volver');

    // Elegir otro nudo lo termina; reiniciar el mismo, no
    p.$('restart').click();
    p.exigir(visible('tour'), 'reiniciar sigue en el recorrido');
    document.querySelectorAll('#catalog button')[4].click();
    p.exigir(!visible('tour'), 'elegir otro nudo lo termina');
    p.exigir(!view.seifert && view.radius === 0.6 && session.repulsion === 'far' && view.autoRotate && !view.walls,
        'queda lo elegido a mano, y vuelve lo demás');

    // Terminarlo mientras se desata: vuelve a ser el nudo
    recorrido(3);
    siguiente();
    siguiente();
    p.exigir(session.untangler, 'se está desatando');
    p.$('tour-close').click();
    p.cuadros(2);
    p.exigir(!session.untangler && !session.four && !p.$('untangle').checked, 'al cerrarlo se apaga');
};
