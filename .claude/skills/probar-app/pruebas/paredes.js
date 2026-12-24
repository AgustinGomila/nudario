/** Las paredes: su opacidad, y los diagramas de un solo color aunque la cuerda tenga varios. */
export default async (p) => {
    const {view, theme} = p.app, salida = {};
    p.cargar('figureEight');
    p.cambiar('color-along', true);
    p.cuadros(60);
    salida.colores = p.foto();
    p.cambiar('plain-diagrams', true);
    p.cuadros(1);
    p.exigir(view.plainDiagrams && p.app._style(null).diagram === theme.diagram, 'los diagramas van de un solo color');
    salida.unColor = p.foto();
    for (const opacidad of [0.4, 0]) {
        p.cambiar('wall-opacity', opacidad);
        p.cuadros(1);
        p.exigir(view.wallOpacity === opacidad, `opacidad ${opacidad}`);
        salida[`opacidad${100 * opacidad}`] = p.foto();
    }
    p.exigir(salida.colores !== salida.unColor && salida.opacidad40 !== salida.opacidad0, 'se ve la diferencia');
    p.cambiar('walls', false);
    p.exigir(p.$('wall-opacity').disabled && p.$('plain-diagrams').disabled, 'sin paredes no hay nada que elegir');
    p.exigir(p.app._style(null).wallOpacity === 1, 'el piso va entero');
    return salida;
};
