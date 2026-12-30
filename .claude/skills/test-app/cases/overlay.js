/** Enciclopedia y teoría en una ventana sobre el simulador: el nudo queda como estaba, y la dirección acompaña. */
export default async (p) => {
    const {session, overlay} = p.app, dialog = p.$('overlay');
    const isReady = (id) => () => p.openFrame?.contentDocument?.readyState === 'complete'
        && p.openFrame.contentDocument.getElementById(id);
    const link = (where, href) => where.querySelector(`a[href="${href}"]`).click();
    const historyLength = history.length;

    p.load('figureEight');
    p.frames(100);
    const {steps} = session, shape = session.knot.positions.slice();
    link(document.querySelector('.topbar'), 'encyclopedia.html');
    await p.until(isReady('encyclopedia-groups'), 'se abre la enciclopedia');
    p.expect(location.hash === '#encyclopedia', 'la dirección lo dice');
    p.frames(30);
    p.expect(session.steps === steps, 'el nudo queda quieto');
    p.expect(!p.openFrame.contentDocument.querySelector('.standalone').checkVisibility(),
        'no se ve el enlace para volver');

    // El tema que se elige en la app llega a la página que ya está cargada
    const {contentDocument: encyclopedia} = p.openFrame;
    document.querySelector('input[name="theme"][value="dark"]').click();
    await p.until(() => encyclopedia.documentElement.dataset.theme === 'dark', 'cambia el tema');
    document.querySelector('input[name="theme"][value="light"]').click();
    await p.until(() => encyclopedia.documentElement.dataset.theme === 'light', 'y vuelve');

    link(dialog.querySelector('nav'), 'theory.html');
    await p.until(isReady('seifert'), 'pasa a la teoría');
    const theory = p.openFrame.contentDocument;
    link(theory, '#seifert');
    await p.until(() => theory.getElementById('seifert').checkVisibility(), 'va al tema');
    p.expect(location.hash === '#theory/seifert' && !theory.getElementById('knot').checkVisibility(), 'y solo a ese');
    p.expect(p.$('overlay-apart').hash === '#seifert', 'en otra pestaña se abre el mismo');
    p.expect(history.length <= historyLength + 1, 'moverse adentro no suma pasos al historial');
    theory.body.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
    await p.until(() => !overlay.isOpen && location.hash === '#figureEight', 'Escape la cierra y vuelve la dirección');
    p.expect(session.knot.positions.every((v, i) => v === shape[i]), 'el nudo está como estaba');
    p.frames(5);
    p.expect(session.steps > steps, 'y sigue relajándose');

    // Elegir uno en la enciclopedia lo muestra en 3D
    link(p.$('topic-knots'), 'encyclopedia.html');
    p.expect(p.openFrame.contentDocument === encyclopedia, 'no se vuelve a cargar');
    [...encyclopedia.querySelectorAll('.card')].find((e) => e.querySelector('strong').textContent === '7₇').click();
    encyclopedia.getElementById('encyclopedia-detail-open').click();
    p.expect(!overlay.isOpen && session.entry.id === 'knot-7-7' && location.hash === '#knot-7-7', 'se ve el elegido');
    p.expect(!encyclopedia.querySelector('dialog[open]'), 'la ficha no queda abierta');
    history.back();
    await p.until(() => session.entry.id === 'figureEight', '«Atrás» vuelve al nudo anterior');

    link(document.querySelector('.topbar'), 'encyclopedia.html');
    p.expect(dialog.scrollWidth <= dialog.clientWidth, 'no se desborda');

    // Un enlace a otro sitio va a otra pestaña: en el marco, la página no se podía volver a abrir
    link(dialog.querySelector('nav'), 'practical-knots.html');
    await p.until(isReady('practical-canvas'), 'pasa a los nudos prácticos');
    const frame = p.openFrame, external = frame.contentDocument.querySelector('a[href*="wikipedia.org"]');
    // La prueba no sale a la red: alcanza con ver a dónde iría
    frame.contentWindow.addEventListener('click', (e) => e.preventDefault(), {once: true});
    external.click();
    p.expect(external.target === '_blank', 'el enlace externo se abre en otra pestaña');
    // Y si el marco igual termina en otro sitio, al volver se carga de nuevo
    frame.src = 'data:text/html,otro sitio';
    await p.until(() => !frame.contentDocument, 'el marco queda en otro sitio');
    p.$('overlay-close').click();
    await p.until(() => !overlay.isOpen, 'se cierra');
    link(document.querySelector('.topbar'), 'practical-knots.html');
    await p.until(isReady('practical-canvas'), 'los nudos prácticos se abren de nuevo');
};
