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

    // La canica: una vuelta de cada lado
    p.cargar('trefoil');
    plano('flat');
    p.cambiar('marble', true);
    p.cambiar('marble-speed', 60);
    p.cuadros(20);
    const canica = () => p.$('live-marble').textContent;
    p.exigir(canica() === 'Canica: primera vuelta, de un lado.', canica());
    fotos.canica = p.foto();
    for (let k = 0; k < 2000 && canica().includes('primera'); k++) p.cuadros(5);
    p.exigir(canica().includes('del otro lado'), canica());
    p.cuadros(60);
    fotos.vuelta = p.foto();
    p.cambiar('marble-trail', false);
    p.cuadros(1);
    fotos.sinEstela = p.foto();
    p.exigir(fotos.sinEstela.dibujo !== fotos.vuelta.dibujo, 'la estela se puede apagar');
    p.cambiar('marble-trail', true);
    p.cambiar('half-turns', 2);
    p.cuadros(2);
    p.exigir(canica().includes('con una vuelta'), canica());
    p.cambiar('marble', false);
    p.cuadros(2);
    p.exigir(p.$('live-marble').hidden, 'sin canica no se dice nada');

    // Lo que pierde el enroscamiento lo gana la torsión
    const reparto = () => [...document.querySelectorAll('#live-body > div:last-child .shape-value')]
        .map((e) => Number(e.textContent.replace(',', '.').replace('−', '-')));
    const suma = () => p.$('live-body').querySelector(':scope > div:last-child > p').textContent;
    p.cargar('tangledCircle');
    p.cambiar('half-turns', 0);
    document.querySelector('input[name="repulsion"][value="far"]').click();
    p.cuadros(2);
    const [enroscado, torcido] = reparto(), sumaban = suma();
    p.cuadros(900);
    const [despues, torcidoDespues] = reparto();
    p.exigir(Math.abs(despues) < Math.abs(enroscado) - 0.5, `se desenrosca: ${enroscado} → ${despues}`);
    p.exigir(Math.abs(despues + torcidoDespues - enroscado - torcido) < 0.001 && suma() === sumaban,
        `y se tuerce: ${torcido} → ${torcidoDespues}. ${suma()}`);
    fotos.reparto = p.foto();
    p.cambiar('half-turns', 1);
    p.cuadros(2);
    p.exigir(suma() !== sumaban && suma().includes(',5'), suma());
    document.querySelector('input[name="repulsion"][value="near"]').click();

    p.cargar('borromean');
    plano('flat');
    p.cambiar('ribbon-width', 2.6);
    p.cuadros(300);
    p.exigir(caras().includes('cada cinta') && session.measure().intact, caras());
    fotos.ancha = p.foto();
    p.cambiar('beads', true);
    p.cuadros(2);
    p.exigir(!view.ribbon && view.beads && !p.$('radius').disabled, 'al revés también');
    p.exigir(reparto().length === 2 && p.$('live-body').lastElementChild.hidden, 'sin cinta no hay torsión');
    return fotos;
};
