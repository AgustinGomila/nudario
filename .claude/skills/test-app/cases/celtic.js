/** Nudos célticos: la grilla regular y la circular, muros con el puntero y el teclado, verlos en 3D y compartirlos. */
export default async (p) => {
    const state = () => p.$('celtic-status').textContent;
    const places = () => [...p.$('celtic-board').querySelectorAll('.switch')];
    const walls = () => p.$('celtic-board').querySelectorAll('.wall').length;
    const tap = (place) => place.dispatchEvent(new MouseEvent('click', {bubbles: true}));
    const move = (id, value) => {
        p.$(id).value = String(value);
        p.$(id).dispatchEvent(new Event('input', {bubbles: true}));
    };
    const shape = (value) => document.querySelector(`input[name="celtic-layout"][value="${value}"]`).click();

    p.frames(5);
    p.$('celtic-open').click();
    p.expect(p.$('celtic').open && state().startsWith('1 cuerda, 17 cruces.'), `se abre: ${state()}`);
    const {width, height} = p.$('celtic-board').getBoundingClientRect();
    p.expect(Math.abs(width - height) < 2 && width > 260, `la grilla es cuadrada: ${width} × ${height}`);
    p.expect(p.$('celtic').scrollHeight <= p.$('celtic').clientHeight, 'entra en la ventana');

    tap(places()[0]);
    p.expect(walls() === 4 && !p.$('celtic-clear').disabled, `el muro se repite: ${walls()}`);
    p.$('celtic-symmetric').click();
    places()[0].focus();
    for (const many of [4, 3]) {
        places()[0].dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true}));
        p.expect(walls() === many && document.activeElement === places()[0], `con el teclado, uno solo: ${walls()}`);
    }
    p.$('celtic-clear').click();
    p.expect(walls() === 0 && p.$('celtic-clear').disabled, 'se sacan todos');

    shape('wheel');
    p.expect(p.$('celtic-columns').max === '12' && p.$('celtic-columns-name').textContent === '5 sectores', 'la rueda');
    move('celtic-rows', 1);
    move('celtic-columns', 3);
    p.expect(state() === '1 cuerda, 3 cruces. Es este: Trébol (3₁).', `un trébol: ${state()}`);
    p.$('celtic-show').click();
    p.expect(!p.$('celtic').open && p.$('knot-name').textContent === 'Tu nudo céltico'
        && p.$('knot-symbol').textContent === '3₁' && location.hash === '#celtic-wheel-3x1-000', 'se ve en 3D');
    p.frames(200);
    p.expect(p.snapshot().data['Sigue siendo el mismo'].startsWith('Sí'), 'sigue siendo el mismo');

    // El más grande, desde la dirección
    p.app.navigation.showKnot(`celtic-panel-6x4-${'0'.repeat(38)}`);
    p.frames(60);
    const snapshot = p.snapshot();
    p.expect(snapshot.data['Sigue siendo el mismo'].startsWith('Sí'), 'también el más grande');
    p.$('drawing-open').click();
    p.expect(p.$('drawing-show').disabled, 'no se abre como dibujo a mano');
    p.$('drawing-close').click();
    p.app.navigation.showKnot('celtic-wheel-8x2-000000000000000011111111');
    p.frames(60);
    p.$('celtic-open').click();
    p.expect(walls() === 8, 'se puede seguir');
    return {snapshot, state: state()};
};
