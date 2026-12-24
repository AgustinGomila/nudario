/** Dibujar un nudo a mano: trazos, cruces que se cambian al tocarlos, qué nudo es, y verlo en 3D. */
export default async (p) => {
    const {session} = p.app, tablero = p.$('drawing-board'), estado = () => p.$('drawing-status').textContent;
    tablero.setPointerCapture = () => {
    };
    const puntero = (tipo, [x, y]) => {
        const {left, top, width, height} = tablero.getBoundingClientRect();
        tablero.dispatchEvent(new PointerEvent(tipo, {
            pointerId: 1, button: tipo === 'pointermove' ? -1 : 0, bubbles: true, cancelable: true,
            clientX: left + width * x / 1000, clientY: top + height * y / 1000,
        }));
    };
    const trazo = (curva, vuelta = 1) => {
        const puntos = Array.from({length: 121}, (_, k) => curva(vuelta * 2 * Math.PI * k / 120 + 0.1));
        puntero('pointerdown', puntos[0]);
        for (const punto of puntos.slice(1)) puntero('pointermove', punto);
        puntero('pointerup', puntos.at(-1));
    };
    const cruces = () => [...tablero.querySelectorAll('.switch')];
    const tocar = (circulo) => {
        const punto = [circulo.cx.baseVal.value + 8, circulo.cy.baseVal.value - 8];
        puntero('pointerdown', punto);
        puntero('pointerup', punto);
    };
    const trebol = (t) => [500 + 130 * (Math.sin(t) + 2 * Math.sin(2 * t)),
        480 + 130 * (Math.cos(t) - 2 * Math.cos(2 * t))];

    p.cuadros(5);
    p.$('drawing-open').click();
    p.exigir(p.$('drawing').open && p.$('drawing-show').disabled && p.$('drawing-undo').disabled, 'se abre vacía');
    const {width, height} = tablero.getBoundingClientRect();
    p.exigir(Math.abs(width - height) < 2 && width > 280, 'el cuadro es cuadrado');
    p.exigir(p.$('drawing').scrollHeight <= p.$('drawing').clientHeight, 'entra en la ventana');

    // Con un trazo que se pasa un poco del comienzo
    trazo(trebol, 1.02);
    p.exigir(cruces().length === 3 && estado() === 'Es este: Trébol (3₁).', `un trébol: ${estado()}`);
    tocar(cruces()[1]);
    p.exigir(estado().startsWith('No está anudado'), 'con un cruce cambiado se deshace');
    cruces()[1].focus();
    cruces()[1].dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true}));
    p.exigir(estado().startsWith('Es este: Trébol') && document.activeElement === cruces()[1],
        'también con el teclado');
    trazo((t) => [500 + 120 * Math.cos(t), 850 + 90 * Math.sin(t)]);
    p.exigir(cruces().length > 3 || estado().startsWith('Son 2'), 'otra cuerda');
    p.$('drawing-undo').click();
    p.exigir(cruces().length === 3 && estado().startsWith('Es este'), 'deshacer la saca');

    p.$('drawing-show').click();
    p.exigir(!p.$('drawing').open && p.$('knot-name').textContent === 'Tu dibujo'
        && p.$('knot-symbol').textContent === '3₁', 'se ve en 3D');
    const direccion = location.hash;
    p.exigir(direccion.startsWith('#dibujo-'), 'la dirección lo guarda');
    p.cuadros(300);
    const foto = p.foto();
    p.exigir(foto.datos['Sigue siendo el mismo'].startsWith('Sí') && foto.datos['Se colorea con tres'].startsWith('Sí'),
        'sigue siendo un trébol');

    // Seguirlo desde otro nudo, y desde la dirección
    p.cargar('hopf');
    p.app.navigation.showKnot(direccion.slice(1));
    p.exigir(session.entry.identity && location.hash === direccion, 'se abre desde la dirección');
    p.cuadros(60);
    p.$('drawing-open').click();
    p.exigir(cruces().length === 3, 'se puede seguir');
    trazo((t) => [500 + 230 * Math.cos(t), 480 + 230 * Math.sin(t)]);
};
