/** Barra superior: cada tema muestra sus opciones, y lo que depende de otra aparece recién al prenderla. */
export default async (p) => {
    const visible = (id) => p.$(id).checkVisibility();
    const topics = [...document.querySelectorAll('[role="tab"]')], output = {};
    p.load('figureEight');
    p.frames(80);
    // Entre el estado y los botones se ve el dibujo, y se lo puede arrastrar
    const foot = document.querySelector('.stage footer').getBoundingClientRect(), {canvas} = p.app.renderer;
    p.expect(document.elementFromPoint(foot.left + foot.width / 2, foot.top + foot.height / 2) === canvas
        && canvas.getBoundingClientRect().bottom >= foot.bottom, 'el dibujo llega hasta abajo');
    const button = p.$('relax-toggle');
    p.expect(button.ariaLabel === 'Pausar' && button.title === 'Pausar (Espacio)', 'el ícono dice qué hace');
    button.click();
    p.frames(1);
    p.expect(button.ariaLabel === 'Relajar' && button.querySelector('.when-paused').checkVisibility()
        && !button.querySelector('.when-relaxing').checkVisibility(), 'en pausa cambia');
    button.click();
    for (const theme of topics) {
        theme.click();
        const panels = [...document.querySelectorAll('[role="tabpanel"]')].filter((panel) => panel.checkVisibility());
        p.expect(panels.length === 1 && panels[0].id === theme.getAttribute('aria-controls'),
            `${theme.textContent}: un solo panel`);
        p.expect(visible('relax-toggle') && visible('recenter'), `${theme.textContent}: la simulación, siempre a mano`);
        output[theme.textContent] = panels[0].innerText;
        const panel = document.querySelector('.panel');
        p.expect(panel.scrollWidth <= panel.clientWidth, `${theme.textContent}: no se desborda`);
    }

    for (const [theme, option, depends] of [
        ['surface', 'seifert', 'seifert-opacity'], ['four', 'four', 'four-angle'],
        ['motion', 'auto-rotate', 'rotation-speed'],
        ['diagrams', 'moves', 'hold-moves'], ['four', 'untangle', 'height-scale'],
    ]) {
        p.$(`topic-${theme}-tab`).click();
        p.expect(!visible(depends), `${depends} no se ve sin ${option}`);
        p.change(option, true);
        p.frames(2);
        p.expect(visible(depends), `${depends} aparece con ${option}`);
        p.change(option, false);
        p.frames(1);
    }

    // Lo prendido se ve, y se apaga, desde cualquier tema
    const labels = () => [...document.querySelectorAll('.chip')].filter((e) => e.checkVisibility());
    for (const id of ['seifert', 'four', 'signs']) p.change(id, true);
    p.$('topic-knots-tab').click();
    p.frames(1);
    p.expect(labels().map((e) => e.textContent).join() === 'Signos,Superficie,Girar en 4D',
        'una etiqueta por cada cosa prendida');
    labels().at(-1).click();
    p.frames(1);
    p.expect(!p.$('four').checked && p.app.session.four === null && labels().length === 2, 'tocarla la apaga');
    p.change('walls', false);
    p.frames(1);
    p.expect(labels().length === 1, 'sin paredes no hay signos');
    p.change('walls', true);
    p.frames(1);
    for (const label of labels()) label.click();
    p.frames(1);
    p.expect(labels().length === 0, 'no queda ninguna');

    // Con el teclado: las flechas dan la vuelta
    topics.at(-1).click();
    topics.at(-1).dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowRight', bubbles: true, cancelable: true}));
    p.expect(document.activeElement === topics[0] && visible('catalog'), 'la flecha pasa del último tema al primero');

    p.$('theme-choice').showPopover();
    p.expect(visible('theme-choice'), 'se abre el tema');
    p.$('help').showPopover();
    p.expect(!visible('theme-choice'), 'abrir la ayuda cierra el tema');
    p.$('help').hidePopover();
    p.$('topic-diagrams-tab').click();
    p.change('moves', true);
    p.frames(1);
    return output;
};
