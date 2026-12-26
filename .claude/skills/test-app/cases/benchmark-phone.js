/** La prueba de rendimiento en un celular: mientras corre se ve el nudo, y el informe entra en la pantalla. */
export const viewport = [390, 844];

export default async (p) => {
    const {app} = p, dialog = p.$('benchmark');
    p.load('trefoil');
    p.frames(5);
    p.$('help').showPopover();
    p.$('benchmark-open').click();
    p.$('benchmark-start').click();
    p.frames(120, 100);
    const running = dialog.getBoundingClientRect(), stage = app.renderer.canvas.getBoundingClientRect();
    p.expect(running.top > stage.top + stage.height / 2, 'mientras corre no tapa el nudo');
    for (let k = 0; k < 1100 && app._benchmark; k++) p.frames(1, 100);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const {top, bottom} = dialog.getBoundingClientRect();
    p.expect(p.$('benchmark-result').checkVisibility() && top >= 0 && bottom <= innerHeight, 'el informe entra');
    p.expect(dialog.scrollWidth <= dialog.clientWidth, 'sin desbordarse a lo ancho');
    return {};
};
