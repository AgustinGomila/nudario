/** Superficie de Seifert: opacidad, género en el panel y seguimiento del nudo. */
export default async (p) => {
    p.load('trefoil');
    p.expect(p.$('seifert-opacity').disabled, 'sin superficie no hay opacidad que elegir');
    p.change('seifert', true);
    p.frames(80);
    p.expect(p.$('seifert-shape').textContent === 'Ahora: género 1, el menor posible.', 'dice el género');
    const output = {trefoil: p.snapshot()};
    p.change('seifert-opacity', 1);
    p.frames(1);
    output.opaque = p.snapshot();
    p.change('seifert-opacity', 0.55);

    document.querySelector('input[name="theme"][value="dark"]').click();
    p.load('borromean');
    p.frames(120);
    output.borromean = p.snapshot();
    p.change('seifert', false);
    p.frames(1);
    p.expect(p.app.surface.surface === null && p.$('seifert-shape').hidden, 'al apagarla no se calcula');
    return output;
};
