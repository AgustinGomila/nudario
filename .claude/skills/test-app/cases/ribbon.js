/** La cuerda como cinta: sus medios giros, sus posiciones, y que se exporte la que se ve. */
export default async (p) => {
    const {session, view} = p.app, snapshots = {}, faces = () => p.$('ribbon-sides').textContent;
    const plane = (value) => document.querySelector(`input[name="ribbon-plane"][value="${value}"]`).click();
    p.$('topic-look-tab').click();
    p.load('trefoil');
    p.choose('rope-shape', 'beads');
    p.choose('rope-shape', 'ribbon');
    p.frames(200);
    p.expect(view.shape === 'ribbon' && !p.$('radius').checkVisibility() && p.$('ribbon-width').checkVisibility(),
        'reemplaza a las cuentas, y el ancho, al grosor');
    p.expect(faces().startsWith('Un medio giro a la derecha') && faces().includes('Möbius'), faces());
    snapshots.flat = p.snapshot();
    plane('upright');
    p.change('half-turns', -2);
    p.frames(20);
    p.expect(faces() === '2 medios giros a la izquierda: dos caras y dos bordes.', faces());
    snapshots.edge = p.snapshot();
    plane('cross');
    p.change('half-turns', 3);
    p.frames(20);
    p.expect(faces().includes('cada plano tiene una sola cara'), faces());
    snapshots.cross = p.snapshot();
    p.$('export-open').click();
    p.expect(p.$('export-info').textContent.includes('de ancho'), p.$('export-info').textContent);
    p.$('export-close').click();

    // La canica: una vuelta de cada lado
    p.load('trefoil');
    plane('flat');
    p.change('marble', true);
    p.change('marble-speed', 60);
    p.frames(20);
    const marble = () => p.$('live-marble').textContent;
    p.expect(marble() === 'Canica: primera vuelta, de un lado.', marble());
    snapshots.marble = p.snapshot();
    for (let k = 0; k < 2000 && marble().includes('primera'); k++) p.frames(5);
    p.expect(marble().includes('del otro lado'), marble());
    p.frames(60);
    snapshots.turn = p.snapshot();
    p.change('marble-trail', false);
    p.frames(1);
    snapshots.noTrail = p.snapshot();
    p.expect(snapshots.noTrail.drawing !== snapshots.turn.drawing, 'la estela se puede apagar');
    p.change('marble-trail', true);
    p.change('half-turns', 2);
    p.frames(2);
    p.expect(marble().includes('con una vuelta'), marble());
    p.change('marble', false);
    p.frames(2);
    p.expect(p.$('live-marble').hidden, 'sin canica no se dice nada');

    // Lo que pierde el enroscamiento lo gana la torsión
    const writheAndTwist = () => [...document.querySelectorAll('#live-body > div:last-child .shape-value')]
        .map((e) => Number(e.textContent.replace(',', '.').replace('−', '-')));
    const sum = () => p.$('live-body').querySelector(':scope > div:last-child > p').textContent;
    p.load('tangledCircle');
    p.change('half-turns', 0);
    document.querySelector('input[name="repulsion"][value="far"]').click();
    p.frames(2);
    const [writhe, twist] = writheAndTwist(), added = sum();
    p.frames(900);
    const [after, twistAfter] = writheAndTwist();
    p.expect(Math.abs(after) < Math.abs(writhe) - 0.5, `se desenrosca: ${writhe} → ${after}`);
    p.expect(Math.abs(after + twistAfter - writhe - twist) < 0.001 && sum() === added,
        `y se tuerce: ${twist} → ${twistAfter}. ${sum()}`);
    snapshots.writheAndTwist = p.snapshot();
    p.change('half-turns', 1);
    p.frames(2);
    p.expect(sum() !== added && sum().includes(',5'), sum());
    document.querySelector('input[name="repulsion"][value="near"]').click();

    p.load('borromean');
    plane('flat');
    p.change('ribbon-width', 2.6);
    p.frames(300);
    p.expect(faces().includes('cada cinta') && session.measure().intact, faces());
    snapshots.wide = p.snapshot();
    p.choose('rope-shape', 'beads');
    p.frames(2);
    p.expect(view.shape === 'beads' && p.$('radius').checkVisibility() && !p.$('half-turns').checkVisibility(),
        'al revés también');
    p.expect(writheAndTwist().length === 2 && p.$('live-body').lastElementChild.hidden, 'sin cinta no hay torsión');
    return snapshots;
};
