/** Cómo se ve la cuerda: curvatura, cuentas y flechas, en los dos temas y con sus etiquetas. */
export default async (p) => {
    const {session, view} = p.app, snapshots = {};
    const passes = (id) => [p.$(id).checked, !p.$('curvature-scale').hidden];
    p.$('topic-look-tab').click();
    p.load('figureEight');
    p.frames(20);
    p.change('color-along', true);
    p.change('color-curvature', true);
    p.frames(2);
    p.expect(!view.colorAlong && !p.$('color-along').checked, 'los colores de la cuerda se excluyen');
    p.expect(passes('color-curvature').every(Boolean), 'y aparece la escala');
    p.expect(!p.$('arrow-size').checkVisibility(), 'sin flechas no hay tamaño que elegir');
    p.change('orientation', true);
    p.change('arrow-size', 4);
    p.frames(2);
    p.expect(p.$('arrow-size').checkVisibility() && view.arrowSize === 4, 'aparece el tamaño');
    snapshots.curvature = p.snapshot();
    p.change('beads', true);
    p.frames(300);
    snapshots.beads = p.snapshot();
    p.change('color-along', true);
    p.frames(2);
    p.expect(!view.colorCurvature && p.$('curvature-scale').hidden, 'al revés también');
    snapshots.length = p.snapshot();

    // Un recorrido las apaga, y al terminar vuelven
    document.querySelectorAll('#tours button')[1].click();
    p.frames(2);
    p.expect(!view.beads && !view.orientation && !view.colorAlong, 'el recorrido las apaga');
    p.$('tour-close').click();
    p.frames(2);
    p.expect(view.beads && view.orientation && view.colorAlong && !view.colorCurvature, 'y vuelven');

    p.load('whitehead');
    p.change('radius', 1.2);
    p.change('color-along', false);
    p.frames(200);
    snapshots.thick = p.snapshot();
    p.change('beads', false);
    p.change('seifert', true);
    p.change('radius', 0.2);
    p.frames(60);
    snapshots.surface = p.snapshot();
    p.expect(session.measure().intact, 'el nudo es el mismo');
    return snapshots;
};
