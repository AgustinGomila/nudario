/** Enciclopedia y teoría en una ventana sobre el simulador: el nudo queda como estaba, y la dirección acompaña. */
export default async (p) => {
    const {session, overlay} = p.app, dialogo = p.$('overlay');
    const lista = (id) => () => p.marcoAbierto?.contentDocument?.readyState === 'complete'
        && p.marcoAbierto.contentDocument.getElementById(id);
    const enlace = (donde, href) => donde.querySelector(`a[href="${href}"]`).click();
    const pasos = history.length;

    p.cargar('figureEight');
    p.cuadros(100);
    const {steps} = session, forma = session.knot.positions.slice();
    enlace(document.querySelector('.topbar'), 'enciclopedia.html');
    await p.hasta(lista('encyclopedia-groups'), 'se abre la enciclopedia');
    p.exigir(location.hash === '#enciclopedia', 'la dirección lo dice');
    p.cuadros(30);
    p.exigir(session.steps === steps, 'el nudo queda quieto');
    p.exigir(!p.marcoAbierto.contentDocument.querySelector('.standalone').checkVisibility(),
        'no se ve el enlace para volver');

    // El tema que se elige en la app llega a la página que ya está cargada
    const {contentDocument: enciclopedia} = p.marcoAbierto;
    document.querySelector('input[name="theme"][value="dark"]').click();
    await p.hasta(() => enciclopedia.documentElement.dataset.theme === 'dark', 'cambia el tema');
    document.querySelector('input[name="theme"][value="light"]').click();
    await p.hasta(() => enciclopedia.documentElement.dataset.theme === 'light', 'y vuelve');

    enlace(dialogo.querySelector('nav'), 'teoria.html');
    await p.hasta(lista('seifert'), 'pasa a la teoría');
    const teoria = p.marcoAbierto.contentDocument;
    enlace(teoria, '#seifert');
    p.exigir(location.hash === '#teoria/seifert' && teoria.defaultView.scrollY > 1000, 'va a la sección');
    p.exigir(history.length <= pasos + 1, 'moverse adentro no suma pasos al historial');
    teoria.body.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
    await p.hasta(() => !overlay.isOpen && location.hash === '#figureEight', 'Escape la cierra y vuelve la dirección');
    p.exigir(session.knot.positions.every((v, i) => v === forma[i]), 'el nudo está como estaba');
    p.cuadros(5);
    p.exigir(session.steps > steps, 'y sigue relajándose');

    // Elegir uno en la enciclopedia lo muestra en 3D
    enlace(p.$('topic-knots'), 'enciclopedia.html');
    p.exigir(p.marcoAbierto.contentDocument === enciclopedia, 'no se vuelve a cargar');
    [...enciclopedia.querySelectorAll('.card')].find((e) => e.querySelector('strong').textContent === '7₇').click();
    enciclopedia.getElementById('encyclopedia-detail-open').click();
    p.exigir(!overlay.isOpen && session.entry.id === 'nudo-7-7' && location.hash === '#nudo-7-7', 'se ve el elegido');
    p.exigir(!enciclopedia.querySelector('dialog[open]'), 'la ficha no queda abierta');
    history.back();
    await p.hasta(() => session.entry.id === 'figureEight', '«Atrás» vuelve al nudo anterior');

    enlace(document.querySelector('.topbar'), 'enciclopedia.html');
    p.exigir(dialogo.scrollWidth <= dialogo.clientWidth, 'no se desborda');
};
