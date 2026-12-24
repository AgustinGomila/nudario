/** Barra superior: cada tema muestra sus opciones, y lo que depende de otra aparece recién al prenderla. */
export default async (p) => {
    const visible = (id) => p.$(id).checkVisibility();
    const temas = [...document.querySelectorAll('[role="tab"]')], salida = {};
    p.cargar('figureEight');
    p.cuadros(80);
    // Entre el estado y los botones se ve el dibujo, y se lo puede arrastrar
    const pie = document.querySelector('.stage footer').getBoundingClientRect(), {canvas} = p.app.renderer;
    p.exigir(document.elementFromPoint(pie.left + pie.width / 2, pie.top + pie.height / 2) === canvas
        && canvas.getBoundingClientRect().bottom >= pie.bottom, 'el dibujo llega hasta abajo');
    const boton = p.$('relax-toggle');
    p.exigir(boton.ariaLabel === 'Pausar' && boton.title === 'Pausar (Espacio)', 'el ícono dice qué hace');
    boton.click();
    p.cuadros(1);
    p.exigir(boton.ariaLabel === 'Relajar' && boton.querySelector('.when-paused').checkVisibility()
        && !boton.querySelector('.when-relaxing').checkVisibility(), 'en pausa cambia');
    boton.click();
    for (const tema of temas) {
        tema.click();
        const paneles = [...document.querySelectorAll('[role="tabpanel"]')].filter((panel) => panel.checkVisibility());
        p.exigir(paneles.length === 1 && paneles[0].id === tema.getAttribute('aria-controls'),
            `${tema.textContent}: un solo panel`);
        p.exigir(visible('relax-toggle') && visible('recenter'), `${tema.textContent}: la simulación, siempre a mano`);
        salida[tema.textContent] = paneles[0].innerText;
        const panel = document.querySelector('.panel');
        p.exigir(panel.scrollWidth <= panel.clientWidth, `${tema.textContent}: no se desborda`);
    }

    for (const [tema, opcion, depende] of [
        ['surface', 'seifert', 'seifert-opacity'], ['four', 'four', 'four-angle'],
        ['motion', 'auto-rotate', 'rotation-speed'],
        ['diagrams', 'moves', 'hold-moves'], ['four', 'untangle', 'height-scale'],
    ]) {
        p.$(`topic-${tema}-tab`).click();
        p.exigir(!visible(depende), `${depende} no se ve sin ${opcion}`);
        p.cambiar(opcion, true);
        p.cuadros(2);
        p.exigir(visible(depende), `${depende} aparece con ${opcion}`);
        p.cambiar(opcion, false);
        p.cuadros(1);
    }

    // Lo prendido se ve, y se apaga, desde cualquier tema
    const etiquetas = () => [...document.querySelectorAll('.chip')].filter((e) => e.checkVisibility());
    for (const id of ['seifert', 'four', 'signs']) p.cambiar(id, true);
    p.$('topic-knots-tab').click();
    p.cuadros(1);
    p.exigir(etiquetas().map((e) => e.textContent).join() === 'Signos,Superficie,Giro en 4D',
        'una etiqueta por cada cosa prendida');
    etiquetas().at(-1).click();
    p.cuadros(1);
    p.exigir(!p.$('four').checked && p.app.session.four === null && etiquetas().length === 2, 'tocarla la apaga');
    p.cambiar('walls', false);
    p.cuadros(1);
    p.exigir(etiquetas().length === 1, 'sin paredes no hay signos');
    p.cambiar('walls', true);
    p.cuadros(1);
    for (const etiqueta of etiquetas()) etiqueta.click();
    p.cuadros(1);
    p.exigir(etiquetas().length === 0, 'no queda ninguna');

    // Con el teclado: las flechas dan la vuelta
    temas.at(-1).click();
    temas.at(-1).dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowRight', bubbles: true, cancelable: true}));
    p.exigir(document.activeElement === temas[0] && visible('catalog'), 'la flecha pasa del último tema al primero');

    p.$('theme-choice').showPopover();
    p.exigir(visible('theme-choice'), 'se abre el tema');
    p.$('help').showPopover();
    p.exigir(!visible('theme-choice'), 'abrir la ayuda cierra el tema');
    p.$('help').hidePopover();
    p.$('topic-diagrams-tab').click();
    p.cambiar('moves', true);
    p.cuadros(1);
    return salida;
};
