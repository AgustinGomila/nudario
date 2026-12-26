/** Con una placa de video lenta, se dibuja con menos píxeles mientras se mueve, y con todos al quedar quieto. */
export const viewport = [390, 844];

export default async (p) => {
    const {app} = p, {canvas} = app.renderer, output = {};
    if (!app._sharpness) return {};
    const setRatio = (value) => Object.defineProperty(window, 'devicePixelRatio', {configurable: true, value});
    setRatio(2);
    p.load('trefoil');
    p.frames(1);
    const full = [canvas.width, canvas.height], share = () => canvas.width / full[0];
    /** Cuadros que duran según lo que se dibujó. */
    const run = (count, pixelsMs) => {
        for (let k = 0; k < count; k++) p.frames(1, Math.max(1000 / 60, 5 + pixelsMs * share() ** 2));
    };
    app.view.waving = true;
    run(300, 10);
    p.expect(share() === 1, 'si llega, con todos');
    p.load('figureEight');
    run(300, 26);
    p.expect(Math.abs(share() - 0.65) < 0.01, `con menos: ${share()}`);
    output.moving = p.snapshot();

    // Se puede tomar la cuerda igual
    const [x0, y0, z0] = app.session.knot.positions, {x, y} = app.camera.project([x0, y0, z0]);
    p.pointer('pointerdown', x, y);
    p.expect(app.session.grabbedVertex !== null, 'el puntero agarra la cuerda');
    p.pointer('pointerup', x, y);

    app.session.relaxing = false;
    app.view.waving = false;
    for (let k = 0; k < 300 && app.session.active; k++) run(1, 26);
    run(30, 26);
    p.expect(canvas.width === full[0] && canvas.height === full[1], 'quieto, con todos');
    p.expect(!app._isDrawn, 'y no se sigue dibujando');
    output.still = p.snapshot();

    setRatio(1);
    app.view.waving = app.session.relaxing = true;
    p.load('trefoil');
    p.frames(300, 31);
    p.expect(canvas.width === canvas.clientWidth, 'nunca menos de un píxel por punto');
    return output;
};
