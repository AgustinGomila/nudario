/** Las opciones del panel vuelven al reabrir la app, y un recorrido no las reemplaza. */
export default async (p) => {
    const open = async (page) => {
        const frameElement = await p.openPage(page);
        await p.until(() => frameElement.contentWindow.nudario?.session.knot, `${page} abre`);
        const {nudario: app, document: doc} = frameElement.contentWindow;
        return {app, $: (id) => doc.getElementById(id), doc, close: () => frameElement.remove()};
    };
    const {view, session} = p.app;
    const numbers = {
        radius: 0.8, 'rope-opacity': 0.5, speed: 12, 'seifert-opacity': 0.8, 'four-speed': 1.5, 'rotation-speed': 1,
        'gravity-strength': 0.012, 'wave-amplitude': 2.5, 'wave-length': 14, 'wave-period': 100, 'wave-pulses': 3,
        'ribbon-width': 2.4, 'half-turns': -3, 'marble-speed': 30, 'arrow-size': 3.5
    };
    const checkboxes = ['color-arcs', 'balanced-numbers', 'signs', 'change-crossings', 'moves', 'hold-moves',
        'seifert', 'marble', 'orientation', 'auto-rotate', 'tumbling', 'pinning', 'gravity', 'wave',
        'wave-single'];
    for (const [id, value] of Object.entries(numbers)) p.change(id, value);
    for (const id of checkboxes) p.change(id, true);
    p.change('marble-trail', false);
    p.choose('rope-shape', 'ribbon');
    p.choose('rope-coloring', 'along');
    document.querySelector('input[name="ribbon-plane"][value="cross"]').click();
    document.querySelector('input[name="rotation-axis"][value="z"]').click();
    document.querySelector('input[name="repulsion"][value="far"]').click();

    // El cuadro con los datos en vivo, y dónde quedó
    p.$('live-title').click();
    for (const key of ['ArrowDown', 'ArrowLeft']) {
        p.$('live-title').dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true}));
    }
    const chosen = JSON.stringify({...view, repulsion: session.repulsion});
    p.expect(view.liveFold === 'folded' && view.liveX === 0.9 && view.liveY === 0.1, 'plegado y corrido');

    const check = async (page, when) => {
        const {app, $, doc, close} = await open(page);
        p.expect(JSON.stringify({...app.view, repulsion: app.session.repulsion}) === chosen,
            `${when}, vuelven: ${JSON.stringify(app.view)}`);
        p.expect(Object.entries(numbers).every(([id, value]) => $(id).valueAsNumber === value)
            && checkboxes.every((id) => $(id).checked)
            && doc.querySelector('input[name="repulsion"][value="far"]').checked, `${when}, los controles lo dicen`);
        close();
    };
    await check('index.html', 'al reabrir');
    await check('en/index.html', 'en el otro idioma');

    document.querySelectorAll('#tours button')[1].click();
    p.frames(5);
    p.expect(!view.seifert && session.repulsion === 'near', 'el recorrido acomoda las opciones');
    await check('index.html', 'después de un recorrido');
    // Con la etiqueta sobre el dibujo se apaga igual que con la casilla
    p.change('seifert', true);
    p.frames(2);
    [...document.querySelectorAll('#layers .chip')].find((e) => !e.hidden).click();

    // Fuera de los límites del control
    localStorage.setItem('nudario-settings', JSON.stringify({radius: 99, seifert: false}));
    const {app, close} = await open('index.html');
    p.expect(app.view.radius === 1.5 && !app.view.seifert, `el grosor no pasa de su máximo: ${app.view.radius}`);
    close();
    return JSON.parse(chosen);
};
