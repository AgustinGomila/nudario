/** La cuerda translúcida, con cada forma: la canica, y lo que se ve a través de ella. */
export default async (p) => {
    const {session} = p.app, output = {};
    /** Sin los píxeles: con flechas sobre lo translúcido, el ruido de la placa de video pasa la tolerancia. */
    const withoutPixels = ({drawing, ...rest}) => rest;
    p.$('topic-look-tab').click();
    p.load('trefoil');
    p.frames(300);
    session.relaxing = false;
    p.change('walls', false);
    p.frames(200);
    output.opaque = p.snapshot();
    p.change('radius', 0.9);
    p.change('rope-opacity', 0.4);
    p.frames(1);
    output.clear = p.snapshot();
    p.expect(output.clear.drawing !== output.opaque.drawing, 'se ve a través');
    p.change('marble', true);
    p.frames(30);
    output.marble = p.snapshot();
    p.expect(output.marble.drawing !== output.clear.drawing, 'se ve la canica');
    p.expect(p.$('live-marble').hidden && !p.$('marble-trail').checkVisibility()
        && p.$('marble-speed').checkVisibility(), 'sin lados ni estela, pero con velocidad');
    p.change('orientation', true);
    p.change('walls', true);
    p.frames(1);
    output.arrows = withoutPixels(p.snapshot());
    p.change('seifert', true);
    p.frames(80);
    output.seifert = withoutPixels(p.snapshot());
    p.change('seifert', false);
    p.change('orientation', false);

    p.change('rope-opacity', 1);
    p.expect(p.app._rollMarble(1) === null, 'por adentro de un tubo opaco no se vería: no anda');
    p.change('rope-opacity', 0.4);
    for (const shape of ['beads', 'ribbon']) {
        p.choose('rope-shape', shape);
        p.frames(30);
        output[shape] = p.snapshot();
        p.change('rope-opacity', 1);
        p.frames(1);
        const opaque = p.snapshot();
        p.expect(opaque.drawing !== output[shape].drawing && p.app._rollMarble(0) !== null, `${shape}: opaca también`);
        p.change('rope-opacity', 0.4);
    }
    output.beads = withoutPixels(output.beads);
    p.choose('rope-shape', 'tube');

    document.querySelector('input[name="theme"][value="dark"]').click();
    session.relaxing = true;
    p.load('borromean');
    p.change('rope-opacity', 0.3);
    p.change('radius', 1.2);
    p.frames(200);
    output.borromean = p.snapshot();
    return output;
};
