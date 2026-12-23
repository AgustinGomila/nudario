/** Nudos célticos: la grilla regular y la circular, muros con el puntero y el teclado, verlos en 3D y compartirlos. */
export default async (p) => {
    const estado = () => p.$('celtic-status').textContent;
    const lugares = () => [...p.$('celtic-board').querySelectorAll('.switch')];
    const muros = () => p.$('celtic-board').querySelectorAll('.wall').length;
    const tocar = (lugar) => lugar.dispatchEvent(new MouseEvent('click', {bubbles: true}));
    const mover = (id, valor) => {
        p.$(id).value = String(valor);
        p.$(id).dispatchEvent(new Event('input', {bubbles: true}));
    };
    const forma = (valor) => document.querySelector(`input[name="celtic-layout"][value="${valor}"]`).click();

    p.cuadros(5);
    p.$('celtic-open').click();
    p.exigir(p.$('celtic').open && estado().startsWith('1 cuerda, 17 cruces.'), `se abre: ${estado()}`);
    const {width, height} = p.$('celtic-board').getBoundingClientRect();
    p.exigir(Math.abs(width - height) < 2 && width > 260, `la grilla es cuadrada: ${width} × ${height}`);
    p.exigir(p.$('celtic').scrollHeight <= p.$('celtic').clientHeight, 'entra en la ventana');

    tocar(lugares()[0]);
    p.exigir(muros() === 4 && !p.$('celtic-clear').disabled, `el muro se repite: ${muros()}`);
    p.$('celtic-symmetric').click();
    lugares()[0].focus();
    for (const muchos of [4, 3]) {
        lugares()[0].dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true}));
        p.exigir(muros() === muchos && document.activeElement === lugares()[0], `con el teclado, uno solo: ${muros()}`);
    }
    p.$('celtic-clear').click();
    p.exigir(muros() === 0 && p.$('celtic-clear').disabled, 'se sacan todos');

    forma('rueda');
    p.exigir(p.$('celtic-columns').max === '12' && p.$('celtic-columns-name').textContent === '5 sectores', 'la rueda');
    mover('celtic-rows', 1);
    mover('celtic-columns', 3);
    p.exigir(estado() === '1 cuerda, 3 cruces. Es este: Trébol (3₁).', `un trébol: ${estado()}`);
    p.$('celtic-show').click();
    p.exigir(!p.$('celtic').open && p.$('knot-name').textContent === 'Tu nudo céltico'
        && p.$('knot-symbol').textContent === '3₁' && location.hash === '#celtico-rueda-3x1-000', 'se ve en 3D');
    p.cuadros(200);
    p.exigir(p.foto().datos['Sigue siendo el mismo'].startsWith('Sí'), 'sigue siendo el mismo');

    // El más grande, desde la dirección
    p.app.navigation.showKnot(`celtico-panel-6x4-${'0'.repeat(38)}`);
    p.cuadros(60);
    const foto = p.foto();
    p.exigir(foto.datos['Sigue siendo el mismo'].startsWith('Sí'), 'también el más grande');
    p.$('drawing-open').click();
    p.exigir(p.$('drawing-show').disabled, 'no se abre como dibujo a mano');
    p.$('drawing-close').click();
    p.app.navigation.showKnot('celtico-rueda-8x2-000000000000000011111111');
    p.cuadros(60);
    p.$('celtic-open').click();
    p.exigir(muros() === 8, 'se puede seguir');
    return {foto, estado: estado()};
};
