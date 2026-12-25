/** Las paredes: su opacidad, y los diagramas de un solo color aunque la cuerda tenga varios. */
export default async (p) => {
    const {view, theme} = p.app, output = {};
    p.load('figureEight');
    p.choose('rope-coloring', 'along');
    p.frames(60);
    output.colors = p.snapshot();
    p.change('plain-diagrams', true);
    p.frames(1);
    p.expect(view.plainDiagrams && p.app._style(null).diagram === theme.diagram, 'los diagramas van de un solo color');
    output.plain = p.snapshot();
    for (const opacity of [0.4, 0]) {
        p.change('wall-opacity', opacity);
        p.frames(1);
        p.expect(view.wallOpacity === opacity, `opacidad ${opacity}`);
        output[`opacity${100 * opacity}`] = p.snapshot();
    }
    p.expect(output.colors !== output.plain && output.opacity40 !== output.opacity0, 'se ve la diferencia');
    p.change('walls', false);
    p.expect(p.$('wall-opacity').disabled && p.$('plain-diagrams').disabled, 'sin paredes no hay nada que elegir');
    p.expect(p.app._style(null).wallOpacity === 1, 'el piso va entero');
    return output;
};
