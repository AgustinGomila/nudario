/** Solo con el teclado: tirar de la cuerda, girar, y dibujar un trébol marcando puntos. */
export default async (p) => {
    const {session, camera, renderer: {canvas}} = p.app, output = {};
    const press = (where, key, options = {}) => where.dispatchEvent(
        new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true, ...options}));
    const prompt = () => p.$('keys-hint').textContent;
    p.load('trefoil');
    p.frames(60);
    p.expect(canvas.tabIndex === 0 && prompt() === '', 'sin usar el teclado no dice nada');
    canvas.focus();
    press(canvas, 'ArrowRight', {shiftKey: true});
    p.frames(1);
    p.expect(prompt().includes('Enter: tomarla') && p.app._highlight(), 'se ve de dónde se va a tirar');
    output.chosen = p.snapshot();
    press(canvas, 'Enter');
    for (let k = 0; k < 12; k++) {
        press(canvas, 'ArrowLeft');
        p.frames(3);
    }
    p.expect(session.grabbedVertex !== null && prompt().includes('soltarla'), 'tira de la cuerda');
    output.pulling = p.snapshot();
    const {steps} = session, {yaw} = camera;
    press(canvas, ' ');
    p.frames(5);
    p.expect(!session.relaxing && session.steps > steps, 'en pausa se puede seguir tirando');
    press(canvas, ' ');
    press(canvas, 'Escape');
    p.expect(session.grabbedVertex === null && session.measure().intact, 'la suelta, y es el mismo nudo');
    press(canvas, 'ArrowLeft');
    p.expect(camera.yaw !== yaw, 'gira la vista');

    // Dibujar
    p.$('drawing-open').focus();
    p.frames(1);
    p.expect(prompt() === '', 'al irse, la indicación se va');
    p.$('drawing-open').click();
    const board = p.$('drawing-board'), state = () => p.$('drawing-status').textContent;
    board.focus();
    let cross = [500, 500];
    const go = (target) => target.forEach((value, axis) => {
        const presses = Math.round((value - cross[axis]) / 10);
        const key = [['ArrowLeft', 'ArrowRight'], ['ArrowUp', 'ArrowDown']][axis][Number(presses > 0)];
        for (let k = 0; k < Math.abs(presses); k++) press(board, key, {shiftKey: true});
        cross = cross.with(axis, cross[axis] + 10 * presses);
    });
    for (let k = 0; k < 12; k++) {
        const t = 2 * Math.PI * k / 12 + 0.1;
        go([500 + 130 * (Math.sin(t) + 2 * Math.sin(2 * t)), 480 + 130 * (Math.cos(t) - 2 * Math.cos(2 * t))]);
        press(board, 'Enter');
    }
    p.expect(state().startsWith('12 puntos marcados'), state());
    press(board, 'Backspace');
    p.expect(state().startsWith('11 puntos marcados'), 'borra el último');
    press(board, 'Enter');
    p.expect(board.querySelector('.preview').getAttribute('d').length > 100, 'se ve la cuerda en curso');
    press(board, 'Enter');
    p.expect(state() === 'Es este: Trébol (3₁).', `un trébol: ${state()}`);
    p.expect(document.activeElement === board, 'sigue en el cuadro');
    p.expect(p.$('drawing').scrollHeight <= p.$('drawing').clientHeight, 'entra en la ventana');
    press(board, 'Enter');
    press(board, 'Escape');
    p.expect(p.$('drawing').open && state().startsWith('Es este'), 'Escape anula los puntos, no la ventana');
    go([700, 300]);
    press(board, 'Enter');
    go([800, 200]);
    p.frames(1);
    return output;
};
