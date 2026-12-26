/** La prueba de rendimiento: corre todas las escenas, arma el informe, y deja el nudo y las opciones como estaban. */
export default async (p) => {
    const {app} = p, {session, view, camera} = app, copied = [];
    Object.defineProperty(navigator, 'clipboard', {
        configurable: true, value: {writeText: async (text) => copied.push(text)},
    });
    p.load('figureEight');
    p.change('radius', 0.5);
    p.choose('rope-shape', 'beads');
    p.frames(60);
    camera.rotate(0.3, 0.1);
    p.frames(1);
    const {steps} = session, before = {
        view: JSON.stringify(view), positions: [...session.knot.positions], eye: camera.eye.join(), size: app.room.size,
        name: p.$('knot-name').textContent, saved: JSON.stringify({...localStorage}), url: location.href,
        events: app.diagnostics.events.length, chart: document.querySelector('.shape-line')?.outerHTML,
    };
    const check = (when) => {
        p.expect(session.steps === steps && session.entry.id === 'figureEight'
            && session.knot.positions.every((v, a) => v === before.positions[a]), `${when}: el nudo`);
        p.expect(JSON.stringify(view) === before.view && camera.eye.join() === before.eye
            && app.room.size === before.size, `${when}: las opciones y la vista`);
        p.expect(p.$('knot-name').textContent === before.name && location.href === before.url
            && JSON.stringify({...localStorage}) === before.saved, `${when}: el panel y lo guardado`);
        p.expect(app.diagnostics.events.length === before.events
            && document.querySelector('.shape-line')?.outerHTML === before.chart, `${when}: lo que se venía anotando`);
    };

    p.$('help').showPopover();
    p.$('benchmark-open').click();
    p.expect(p.$('benchmark').open && !p.$('help').matches(':popover-open'), 'se abre desde la ayuda');
    p.expect(/\d+ segundos/.test(p.$('benchmark-length').textContent), 'dice cuánto dura');
    p.$('benchmark-start').click();
    p.frames(200);
    p.expect(session.entry.id === 'trefoil' && p.$('benchmark-progress').value > 0, 'corre');
    p.$('benchmark-close').click();
    await new Promise((resolve) => setTimeout(resolve, 50));
    check('al cerrarla antes');

    p.$('benchmark-open').click();
    p.$('benchmark-start').click();
    const seen = new Set();
    for (let k = 0; k < 1200 && app._benchmark; k++) {
        p.frames(1, 100);
        seen.add(p.$('benchmark-scene').textContent);
    }
    p.expect(!app._benchmark && seen.size === 10, `termina, con ${seen.size} escenas`);
    check('al terminar');
    await new Promise((resolve) => setTimeout(resolve, 300));
    p.expect(p.$('benchmark-result').checkVisibility() && p.$('benchmark-list').children.length === 18, 'el resultado');
    p.$('benchmark-copy').click();
    await new Promise((resolve) => setTimeout(resolve, 20));
    const report = JSON.parse(copied[0].split('\n').at(-1));
    p.expect(report.scenes.length === 10 && report.device.gpu.length > 0 && report.device.canvas[0] > 0
        && Math.abs(report.refresh - 10) < 0.1, 'el informe');
    p.expect(p.$('benchmark-status').textContent !== '', 'avisa que lo copió');
    return {};
};
