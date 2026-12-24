/** Cómo se ve la cuerda: curvatura, cuentas y flechas, en los dos temas y con sus etiquetas. */
export default async (p) => {
    const {session, view} = p.app, fotos = {};
    const pasa = (id) => [p.$(id).checked, !p.$('curvature-scale').hidden];
    p.$('topic-look-tab').click();
    p.cargar('figureEight');
    p.cuadros(20);
    p.cambiar('color-along', true);
    p.cambiar('color-curvature', true);
    p.cuadros(2);
    p.exigir(!view.colorAlong && !p.$('color-along').checked, 'los colores de la cuerda se excluyen');
    p.exigir(pasa('color-curvature').every(Boolean), 'y aparece la escala');
    p.exigir(!p.$('arrow-size').checkVisibility(), 'sin flechas no hay tamaño que elegir');
    p.cambiar('orientation', true);
    p.cambiar('arrow-size', 4);
    p.cuadros(2);
    p.exigir(p.$('arrow-size').checkVisibility() && view.arrowSize === 4, 'aparece el tamaño');
    fotos.curvatura = p.foto();
    p.cambiar('beads', true);
    p.cuadros(300);
    fotos.cuentas = p.foto();
    p.cambiar('color-along', true);
    p.cuadros(2);
    p.exigir(!view.colorCurvature && p.$('curvature-scale').hidden, 'al revés también');
    fotos.largo = p.foto();

    // Un recorrido las apaga, y al terminar vuelven
    document.querySelectorAll('#tours button')[1].click();
    p.cuadros(2);
    p.exigir(!view.beads && !view.orientation && !view.colorAlong, 'el recorrido las apaga');
    p.$('tour-close').click();
    p.cuadros(2);
    p.exigir(view.beads && view.orientation && view.colorAlong && !view.colorCurvature, 'y vuelven');

    p.cargar('whitehead');
    p.cambiar('radius', 1.2);
    p.cambiar('color-along', false);
    p.cuadros(200);
    fotos.gruesa = p.foto();
    p.cambiar('beads', false);
    p.cambiar('seifert', true);
    p.cambiar('radius', 0.2);
    p.cuadros(60);
    fotos.superficie = p.foto();
    p.exigir(session.measure().intact, 'el nudo es el mismo');
    return fotos;
};
