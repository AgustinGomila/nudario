/** Cómo se ve la cuerda: curvatura, cuentas y flechas, en los dos temas y con sus etiquetas. */
export default async (p) => {
    const {session, view} = p.app, snapshots = {};
    p.$('topic-look-tab').click();
    p.load('figureEight');
    p.frames(20);
    p.choose('rope-coloring', 'along');
    p.choose('rope-coloring', 'curvature');
    p.frames(2);
    p.expect(view.coloring === 'curvature' && !p.$('curvature-scale').hidden, 'aparece la escala');
    p.expect(!p.$('arrow-size').checkVisibility(), 'sin flechas no hay tamaño que elegir');
    p.change('orientation', true);
    p.change('arrow-size', 4);
    p.frames(2);
    p.expect(p.$('arrow-size').checkVisibility() && view.arrowSize === 4, 'aparece el tamaño');
    snapshots.curvature = p.snapshot();
    p.choose('rope-shape', 'beads');
    p.frames(300);
    snapshots.beads = p.snapshot();
    p.choose('rope-coloring', 'along');
    p.frames(2);
    p.expect(p.$('curvature-scale').hidden, 'y se va');
    snapshots.length = p.snapshot();

    // Un recorrido las apaga, y al terminar vuelven
    document.querySelectorAll('#tours button')[1].click();
    p.frames(2);
    p.expect(view.shape === 'tube' && !view.orientation && view.coloring === 'rope', 'el recorrido las apaga');
    p.$('tour-close').click();
    p.frames(2);
    p.expect(view.shape === 'beads' && view.orientation && view.coloring === 'along', 'y vuelven');

    p.load('whitehead');
    p.change('radius', 1.2);
    p.choose('rope-coloring', 'rope');
    p.frames(200);
    snapshots.thick = p.snapshot();
    p.choose('rope-shape', 'tube');
    p.change('seifert', true);
    p.change('radius', 0.2);
    p.frames(60);
    snapshots.surface = p.snapshot();
    p.expect(session.measure().intact, 'el nudo es el mismo');
    return snapshots;
};
