/** Superficie de Seifert: opacidad, género en el panel y seguimiento del nudo. */
export default async (p) => {
    p.cargar('trefoil');
    p.exigir(p.$('seifert-opacity').disabled, 'sin superficie no hay opacidad que elegir');
    p.cambiar('seifert', true);
    p.cuadros(80);
    p.exigir(p.$('seifert-shape').textContent === 'Ahora: género 1, el menor posible.', 'dice el género');
    const salida = {trebol: p.foto()};
    p.cambiar('seifert-opacity', 1);
    p.cuadros(1);
    salida.opaca = p.foto();
    p.cambiar('seifert-opacity', 0.55);

    document.querySelector('input[name="theme"][value="dark"]').click();
    p.cargar('borromean');
    p.cuadros(120);
    salida.borromeos = p.foto();
    p.cambiar('seifert', false);
    p.cuadros(1);
    p.exigir(p.app.surface.surface === null && p.$('seifert-shape').hidden, 'al apagarla no se calcula');
    return salida;
};
