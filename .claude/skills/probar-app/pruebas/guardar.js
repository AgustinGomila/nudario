/** Las opciones del panel vuelven al reabrir la app, y un recorrido no las reemplaza. */
export default async (p) => {
    const abrir = async (pagina) => {
        const marco = document.createElement('iframe');
        marco.style.cssText = 'position: fixed; inset: 0; width: 100%; height: 100%; border: 0';
        marco.src = pagina;
        document.body.append(marco);
        for (let k = 0; k < 300 && !marco.contentWindow.nudario?.session.knot; k++) {
            await new Promise((r) => setTimeout(r, 30));
        }
        const {nudario: app, document: doc} = marco.contentWindow;
        p.exigir(app, `${pagina} abre`);
        return {app, $: (id) => doc.getElementById(id), doc, cerrar: () => marco.remove()};
    };
    const {view, session} = p.app;
    const numeros = {
        radius: 0.8, speed: 12, 'seifert-opacity': 0.8, 'four-speed': 1.5, 'rotation-speed': 1,
        'gravity-strength': 0.012, 'wave-amplitude': 2.5, 'wave-length': 14, 'wave-period': 100, 'wave-pulses': 3,
        'ribbon-width': 2.4, 'half-turns': -3, 'marble-speed': 30, 'arrow-size': 3.5
    };
    const casillas = ['color-arcs', 'signs', 'change-crossings', 'moves', 'hold-moves', 'seifert', 'color-along',
        'ribbon', 'marble', 'orientation', 'auto-rotate', 'pinning', 'gravity', 'wave'];
    for (const [id, valor] of Object.entries(numeros)) p.cambiar(id, valor);
    for (const id of casillas) p.cambiar(id, true);
    p.cambiar('marble-trail', false);
    document.querySelector('input[name="ribbon-plane"][value="cross"]').click();
    document.querySelector('input[name="rotation-axis"][value="z"]').click();
    document.querySelector('input[name="repulsion"][value="far"]').click();

    // El cuadro con los datos en vivo, y dónde quedó
    p.$('live-title').click();
    for (const key of ['ArrowDown', 'ArrowLeft']) {
        p.$('live-title').dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true}));
    }
    const elegidas = JSON.stringify({...view, repulsion: session.repulsion});
    p.exigir(view.liveFold === 'folded' && view.liveX === 0.9 && view.liveY === 0.1, 'plegado y corrido');

    const comprobar = async (pagina, cuando) => {
        const {app, $, doc, cerrar} = await abrir(pagina);
        p.exigir(JSON.stringify({...app.view, repulsion: app.session.repulsion}) === elegidas,
            `${cuando}, vuelven: ${JSON.stringify(app.view)}`);
        p.exigir(Object.entries(numeros).every(([id, valor]) => $(id).valueAsNumber === valor)
            && casillas.every((id) => $(id).checked)
            && doc.querySelector('input[name="repulsion"][value="far"]').checked, `${cuando}, los controles lo dicen`);
        cerrar();
    };
    await comprobar('index.html', 'al reabrir');
    await comprobar('en/index.html', 'en el otro idioma');

    document.querySelectorAll('#tours button')[1].click();
    p.cuadros(5);
    p.exigir(!view.seifert && session.repulsion === 'near', 'el recorrido acomoda las opciones');
    await comprobar('index.html', 'después de un recorrido');
    // Con la etiqueta sobre el dibujo se apaga igual que con la casilla
    p.cambiar('seifert', true);
    p.cuadros(2);
    [...document.querySelectorAll('#layers .chip')].find((e) => !e.hidden).click();

    // Fuera de los límites del control
    localStorage.setItem('nudario-settings', JSON.stringify({radius: 99, seifert: false}));
    const {app, cerrar} = await abrir('index.html');
    p.exigir(app.view.radius === 1.5 && !app.view.seifert, `el grosor no pasa de su máximo: ${app.view.radius}`);
    cerrar();
    return JSON.parse(elegidas);
};
