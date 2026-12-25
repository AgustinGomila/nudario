/** Viajar por la cinta con la canica: la vista, los controles, pasar de una cuerda a otra, y volver. */
export default async (p) => {
    const {app} = p, {session, view, ride, camera} = app, output = {}, canvas = app.renderer.canvas;
    /** Sin los píxeles: con flechas sobre lo translúcido, el ruido de la placa de video pasa la tolerancia. */
    const withoutPixels = ({drawing, ...rest}) => rest;
    p.$('topic-look-tab').click();
    p.load('trefoil');
    p.frames(300);
    p.expect(!p.$('ride').checkVisibility(), 'sin canica no hay viaje');
    p.choose('rope-shape', 'ribbon');
    p.change('marble', true);
    p.frames(1);
    p.expect(p.$('ride').checkVisibility(), 'con ella, sí');
    const before = [...camera.viewProjection];
    p.change('ride', true);
    p.frames(60);
    output.start = p.snapshot();
    p.expect(app.pointer.camera === ride && p.$('ride-next').hidden, 'hay una sola cuerda');
    p.expect([...document.querySelectorAll('#layers .chip')].some((e) => !e.hidden && e.textContent === 'De viaje'),
        'una etiqueta lo dice');

    // Arrastrar es mirar alrededor: la cuerda no se toma
    const {left, top, width, height} = canvas.getBoundingClientRect(), x = left + width / 2, y = top + height / 2;
    const send = (type, dx) => canvas.dispatchEvent(new PointerEvent(type, {
        pointerId: 1, pointerType: 'mouse', button: 0, clientX: x + dx, clientY: y, bubbles: true,
    }));
    canvas.setPointerCapture = () => undefined;
    const {right} = ride.basis;
    send('pointerdown', 0);
    send('pointermove', 80);
    p.expect(session.grabbedVertex === null && right.some((v, c) => Math.abs(v - ride.basis.right[c]) > 0.1),
        'arrastrar mira alrededor');
    send('pointerup', 80);
    p.press('c');
    p.frames(1);

    // Una vuelta después está del otro lado
    p.change('marble-speed', 60);
    for (let k = 0; k < 400 && !p.$('live-marble').textContent.includes('segunda'); k++) p.frames(5);
    p.frames(10);
    p.expect(p.$('live-marble').textContent.includes('del otro lado'), p.$('live-marble').textContent);
    output.otherSide = p.snapshot();
    p.press('Escape');
    p.frames(1);
    p.expect(!view.riding && !p.$('ride').checked && app.pointer.camera === camera, 'Escape termina el viaje');
    p.expect(camera.viewProjection.every((v, i) => Math.abs(v - before[i]) < 0.05), 'y se vuelve a ver como antes');

    p.load('borromean');
    p.change('ride', true);
    p.frames(5);
    p.expect(!p.$('ride-next').hidden, 'en un enlace se puede cambiar de cuerda');
    p.$('ride-next').click();
    p.frames(30);
    p.expect(ride.component === 1, 'pasa a la segunda');
    output.second = p.snapshot();
    p.change('marble', false);
    p.frames(1);
    p.expect(!view.riding, 'sin canica se termina');
    p.change('marble', true);
    p.frames(1);
    p.expect(!view.riding, 'y no vuelve solo');
    p.change('ride', true);
    p.load('figureEight');
    p.frames(1);
    p.expect(!view.riding, 'al cargar otro nudo, primero se lo ve entero');

    // Por adentro de la cuerda
    p.load('borromean');
    p.choose('rope-shape', 'tube');
    p.change('radius', 0.7);
    p.change('rope-opacity', 0.4);
    p.frames(200);
    const outside = p.snapshot().drawing;
    p.change('ride', true);
    p.frames(60);
    output.inside = p.snapshot();
    ride.zoom(0.01);
    p.frames(1);
    p.expect(app._inside().first, 'desde la canica misma');
    output.first = p.snapshot();
    p.change('seifert', true);
    p.change('orientation', true);
    p.frames(60);
    output.everything = withoutPixels(p.snapshot());
    p.change('seifert', false);
    p.change('orientation', false);
    for (const shape of ['ribbon', 'beads']) {
        p.choose('rope-shape', shape);
        p.frames(30);
        p.expect(view.riding && app._inside() === null, 'cambia de forma sin bajarse');
        output[shape] = p.snapshot();
    }
    p.choose('rope-shape', 'tube');
    p.change('rope-opacity', 1);
    p.frames(2);
    p.expect(view.riding && app._inside() !== null, 'por adentro de un tubo opaco también se viaja');
    output.tunnel = p.snapshot();
    p.press('Escape');
    p.frames(2);
    p.expect(app._rollMarble(1) === null, 'desde afuera, esa canica no se ve');
    output.after = p.snapshot();
    p.expect(output.after.drawing !== outside, 'y se la ve de afuera');
    return output;
};
