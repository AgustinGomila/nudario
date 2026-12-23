/** Enciclopedia y teoría en una ventana sobre el simulador: el nudo queda como estaba, y la dirección acompaña. */
export default async (p) => {
    const {session, overlay} = p.app, dialogo = p.$('overlay');
    const hasta = async (condicion, texto) => {
        for (let k = 0; k < 200 && !condicion(); k++) await new Promise((r) => setTimeout(r, 30));
        p.exigir(condicion(), texto);
    };
    const marco = () => dialogo.querySelector('iframe:not([hidden])');
    const lista = (id) => () => marco()?.contentDocument?.readyState === 'complete'
        && marco().contentDocument.getElementById(id);
    const enlace = (donde, href) => donde.querySelector(`a[href="${href}"]`).click();
    const pasos = history.length;

    p.cargar('figureEight');
    p.cuadros(100);
    const {steps} = session, forma = session.knot.positions.slice();
    enlace(document.querySelector('.topbar'), 'enciclopedia.html');
    await hasta(lista('encyclopedia-groups'), 'se abre la enciclopedia');
    p.exigir(location.hash === '#enciclopedia', 'la dirección lo dice');
    p.cuadros(30);
    p.exigir(session.steps === steps, 'el nudo queda quieto');
    p.exigir(!marco().contentDocument.querySelector('.standalone').checkVisibility(), 'no se ve el enlace para volver');

    // El tema que se elige en la app llega a la página que ya está cargada
    const {contentDocument: enciclopedia} = marco();
    document.querySelector('input[name="theme"][value="dark"]').click();
    await hasta(() => enciclopedia.documentElement.dataset.theme === 'dark', 'cambia el tema');
    document.querySelector('input[name="theme"][value="light"]').click();
    await hasta(() => enciclopedia.documentElement.dataset.theme === 'light', 'y vuelve');

    enlace(dialogo.querySelector('nav'), 'teoria.html');
    await hasta(lista('seifert'), 'pasa a la teoría');
    const teoria = marco().contentDocument;
    enlace(teoria, '#seifert');
    p.exigir(location.hash === '#teoria/seifert' && teoria.defaultView.scrollY > 1000, 'va a la sección');
    p.exigir(history.length <= pasos + 1, 'moverse adentro no suma pasos al historial');
    teoria.body.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
    await hasta(() => !overlay.isOpen && location.hash === '#figureEight', 'Escape la cierra y vuelve la dirección');
    p.exigir(session.knot.positions.every((v, i) => v === forma[i]), 'el nudo está como estaba');
    p.cuadros(5);
    p.exigir(session.steps > steps, 'y sigue relajándose');

    // Elegir uno en la enciclopedia lo muestra en 3D
    enlace(p.$('topic-knots'), 'enciclopedia.html');
    p.exigir(marco().contentDocument === enciclopedia, 'no se vuelve a cargar');
    [...enciclopedia.querySelectorAll('.card')].find((e) => e.querySelector('strong').textContent === '7₇').click();
    enciclopedia.getElementById('encyclopedia-detail-open').click();
    p.exigir(!overlay.isOpen && session.entry.id === 'nudo-7-7' && location.hash === '#nudo-7-7', 'se ve el elegido');
    p.exigir(!enciclopedia.querySelector('dialog[open]'), 'la ficha no queda abierta');
    history.back();
    await hasta(() => session.entry.id === 'figureEight', '«Atrás» vuelve al nudo anterior');

    enlace(document.querySelector('.topbar'), 'enciclopedia.html');
    p.exigir(dialogo.scrollWidth <= dialogo.clientWidth, 'no se desborda');
};
