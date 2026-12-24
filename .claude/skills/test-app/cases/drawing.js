/** Dibujar un nudo a mano: trazos, cruces que se cambian al tocarlos, qué nudo es, y verlo en 3D. */
export default async (p) => {
    const {session} = p.app, board = p.$('drawing-board'), state = () => p.$('drawing-status').textContent;
    board.setPointerCapture = () => {
    };
    const pointer = (type, [x, y]) => {
        const {left, top, width, height} = board.getBoundingClientRect();
        board.dispatchEvent(new PointerEvent(type, {
            pointerId: 1, button: type === 'pointermove' ? -1 : 0, bubbles: true, cancelable: true,
            clientX: left + width * x / 1000, clientY: top + height * y / 1000,
        }));
    };
    const stroke = (curve, turn = 1) => {
        const points = Array.from({length: 121}, (_, k) => curve(turn * 2 * Math.PI * k / 120 + 0.1));
        pointer('pointerdown', points[0]);
        for (const point of points.slice(1)) pointer('pointermove', point);
        pointer('pointerup', points.at(-1));
    };
    const crossings = () => [...board.querySelectorAll('.switch')];
    const tap = (circle) => {
        const point = [circle.cx.baseVal.value + 8, circle.cy.baseVal.value - 8];
        pointer('pointerdown', point);
        pointer('pointerup', point);
    };
    const trefoil = (t) => [500 + 130 * (Math.sin(t) + 2 * Math.sin(2 * t)),
        480 + 130 * (Math.cos(t) - 2 * Math.cos(2 * t))];

    p.frames(5);
    p.$('drawing-open').click();
    p.expect(p.$('drawing').open && p.$('drawing-show').disabled && p.$('drawing-undo').disabled, 'se abre vacía');
    const {width, height} = board.getBoundingClientRect();
    p.expect(Math.abs(width - height) < 2 && width > 280, 'el cuadro es cuadrado');
    p.expect(p.$('drawing').scrollHeight <= p.$('drawing').clientHeight, 'entra en la ventana');

    // Con un trazo que se pasa un poco del comienzo
    stroke(trefoil, 1.02);
    p.expect(crossings().length === 3 && state() === 'Es este: Trébol (3₁).', `un trébol: ${state()}`);
    tap(crossings()[1]);
    p.expect(state().startsWith('No está anudado'), 'con un cruce cambiado se deshace');
    crossings()[1].focus();
    crossings()[1].dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true}));
    p.expect(state().startsWith('Es este: Trébol') && document.activeElement === crossings()[1],
        'también con el teclado');
    stroke((t) => [500 + 120 * Math.cos(t), 850 + 90 * Math.sin(t)]);
    p.expect(crossings().length > 3 || state().startsWith('Son 2'), 'otra cuerda');
    p.$('drawing-undo').click();
    p.expect(crossings().length === 3 && state().startsWith('Es este'), 'deshacer la saca');

    p.$('drawing-show').click();
    p.expect(!p.$('drawing').open && p.$('knot-name').textContent === 'Tu dibujo'
        && p.$('knot-symbol').textContent === '3₁', 'se ve en 3D');
    const address = location.hash;
    p.expect(address.startsWith('#drawing-'), 'la dirección lo guarda');
    p.frames(300);
    const snapshot = p.snapshot();
    p.expect(snapshot.data['Sigue siendo el mismo'].startsWith('Sí')
        && snapshot.data['Se colorea con tres'].startsWith('Sí'),
        'sigue siendo un trébol');

    // Seguirlo desde otro nudo, y desde la dirección
    p.load('hopf');
    p.app.navigation.showKnot(address.slice(1));
    p.expect(session.entry.identity && location.hash === address, 'se abre desde la dirección');
    p.frames(60);
    p.$('drawing-open').click();
    p.expect(crossings().length === 3, 'se puede seguir');
    stroke((t) => [500 + 230 * Math.cos(t), 480 + 230 * Math.sin(t)]);
};
