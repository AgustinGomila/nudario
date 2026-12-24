/** La cuerda como cinta: sus medios giros, sus posiciones, y que se exporte la que se ve. */
export default async (p) => {
    const {session, view} = p.app, fotos = {}, caras = () => p.$('ribbon-sides').textContent;
    const plano = (valor) => document.querySelector(`input[name="ribbon-plane"][value="${valor}"]`).click();
    p.$('topic-look-tab').click();
    p.cargar('trefoil');
    p.cambiar('beads', true);
    p.cambiar('ribbon', true);
    p.cuadros(200);
    p.exigir(!view.beads && !p.$('beads').checked && p.$('radius').disabled, 'reemplaza a las cuentas y al grosor');
    p.exigir(caras().startsWith('Un medio giro a la derecha') && caras().includes('Möbius'), caras());
    fotos.acostada = p.foto();
    plano('upright');
    p.cambiar('half-turns', -2);
    p.cuadros(20);
    p.exigir(caras() === '2 medios giros a la izquierda: dos caras y dos bordes.', caras());
    fotos.canto = p.foto();
    plano('cross');
    p.cambiar('half-turns', 3);
    p.cuadros(20);
    p.exigir(caras().includes('cada plano tiene una sola cara'), caras());
    fotos.cruz = p.foto();
    p.$('export-open').click();
    p.exigir(p.$('export-info').textContent.includes('de ancho'), p.$('export-info').textContent);
    p.$('export-close').click();

    p.cargar('borromean');
    plano('flat');
    p.cambiar('ribbon-width', 2.6);
    p.cuadros(300);
    p.exigir(caras().includes('cada cinta') && session.measure().intact, caras());
    fotos.ancha = p.foto();
    p.cambiar('beads', true);
    p.cuadros(2);
    p.exigir(!view.ribbon && view.beads && !p.$('radius').disabled, 'al revés también');
    return fotos;
};
