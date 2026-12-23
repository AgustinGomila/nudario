/** Solo con el teclado: tirar de la cuerda, girar, y dibujar un trébol marcando puntos. */
export default async (p) => {
    const {session, camera, renderer: {canvas}} = p.app, salida = {};
    const apretar = (donde, key, opciones = {}) => donde.dispatchEvent(
        new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true, ...opciones}));
    const indicacion = () => p.$('keys-hint').textContent;
    p.cargar('trefoil');
    p.cuadros(60);
    p.exigir(canvas.tabIndex === 0 && indicacion() === '', 'sin usar el teclado no dice nada');
    canvas.focus();
    apretar(canvas, 'ArrowRight', {shiftKey: true});
    p.cuadros(1);
    p.exigir(indicacion().includes('Enter: tomarla') && p.app._highlight(), 'se ve de dónde se va a tirar');
    salida.elegido = p.foto();
    apretar(canvas, 'Enter');
    for (let k = 0; k < 12; k++) {
        apretar(canvas, 'ArrowLeft');
        p.cuadros(3);
    }
    p.exigir(session.grabbedVertex !== null && indicacion().includes('soltarla'), 'tira de la cuerda');
    salida.tirando = p.foto();
    const {steps} = session, {yaw} = camera;
    apretar(canvas, ' ');
    p.cuadros(5);
    p.exigir(!session.relaxing && session.steps > steps, 'en pausa se puede seguir tirando');
    apretar(canvas, ' ');
    apretar(canvas, 'Escape');
    p.exigir(session.grabbedVertex === null && session.measure().intact, 'la suelta, y es el mismo nudo');
    apretar(canvas, 'ArrowLeft');
    p.exigir(camera.yaw !== yaw, 'gira la vista');

    // Dibujar
    p.$('drawing-open').focus();
    p.cuadros(1);
    p.exigir(indicacion() === '', 'al irse, la indicación se va');
    p.$('drawing-open').click();
    const tablero = p.$('drawing-board'), estado = () => p.$('drawing-status').textContent;
    tablero.focus();
    let cruz = [500, 500];
    const ir = (destino) => destino.forEach((valor, eje) => {
        const pasos = Math.round((valor - cruz[eje]) / 10);
        const tecla = [['ArrowLeft', 'ArrowRight'], ['ArrowUp', 'ArrowDown']][eje][Number(pasos > 0)];
        for (let k = 0; k < Math.abs(pasos); k++) apretar(tablero, tecla, {shiftKey: true});
        cruz = cruz.with(eje, cruz[eje] + 10 * pasos);
    });
    for (let k = 0; k < 12; k++) {
        const t = 2 * Math.PI * k / 12 + 0.1;
        ir([500 + 130 * (Math.sin(t) + 2 * Math.sin(2 * t)), 480 + 130 * (Math.cos(t) - 2 * Math.cos(2 * t))]);
        apretar(tablero, 'Enter');
    }
    p.exigir(estado().startsWith('12 puntos marcados'), estado());
    apretar(tablero, 'Backspace');
    p.exigir(estado().startsWith('11 puntos marcados'), 'borra el último');
    apretar(tablero, 'Enter');
    p.exigir(tablero.querySelector('.preview').getAttribute('d').length > 100, 'se ve la cuerda en curso');
    apretar(tablero, 'Enter');
    p.exigir(estado() === 'Es este: Trébol (3₁).', `un trébol: ${estado()}`);
    p.exigir(document.activeElement === tablero, 'sigue en el cuadro');
    p.exigir(p.$('drawing').scrollHeight <= p.$('drawing').clientHeight, 'entra en la ventana');
    apretar(tablero, 'Enter');
    apretar(tablero, 'Escape');
    p.exigir(p.$('drawing').open && estado().startsWith('Es este'), 'Escape anula los puntos, no la ventana');
    ir([700, 300]);
    apretar(tablero, 'Enter');
    ir([800, 200]);
    p.cuadros(1);
    return salida;
};
