/** El gráfico de la forma: baja mientras la cuerda se acomoda, empieza de nuevo con otro nudo y se puede recorrer. */
export default async (p) => {
    const {session} = p.app, salida = {};
    const textos = () => [...document.querySelectorAll('.shape-chart')].map((e) => e.innerText.replace(/\s+/g, ' '));
    const linea = () => document.querySelector('.shape-line').getAttribute('d');
    const valor = () => parseFloat(document.querySelector('.shape-value').textContent.replace(',', '.'));
    p.cargar('threeTwist');
    p.cuadros(1);
    const antes = valor();
    p.cuadros(400);
    p.exigir(valor() < antes / 2, `los cruces promedio bajan: ${antes} → ${valor()}`);
    p.exigir(textos()[0].includes('Nunca menos de 5.') && textos()[1].includes('Siempre más de 2.'), textos().join());

    // El cuadro: arriba a la derecha, se arrastra, se pliega y se cierra
    const cuadro = () => p.$('live').getBoundingClientRect(), lienzo = p.$('stage').getBoundingClientRect();
    const titulo = p.$('live-title'), {view} = p.app;
    p.exigir(Math.abs(cuadro().right - lienzo.right + 16) < 1 && Math.abs(cuadro().top - lienzo.top - 16) < 1,
        'empieza arriba a la derecha');
    salida.arriba = p.foto();
    const puntero = (tipo, x, y) => titulo.dispatchEvent(new PointerEvent(tipo, {
        clientX: x, clientY: y, isPrimary: true, pointerId: 1, bubbles: true, cancelable: true,
    }));
    titulo.setPointerCapture = () => {
    };
    const antesDeMover = cuadro();
    puntero('pointerdown', 900, 100);
    puntero('pointermove', 800, 150);
    puntero('pointerup', 800, 150);
    titulo.click();
    p.exigir(Math.abs(antesDeMover.left - cuadro().left - 100) < 1 && Math.abs(cuadro().top - antesDeMover.top - 50) < 1
        && titulo.ariaExpanded === 'true', 'sigue al puntero, y no se pliega al soltarlo');
    puntero('pointerdown', 800, 150);
    puntero('pointermove', -5000, 5000);
    puntero('pointerup', -5000, 5000);
    titulo.click();
    p.exigir(cuadro().left >= lienzo.left && cuadro().bottom <= lienzo.bottom && view.liveX === 0 && view.liveY === 1,
        'no se va del dibujo');
    titulo.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowRight', bubbles: true, cancelable: true}));
    p.exigir(view.liveX === 0.1, 'con las flechas también se mueve');
    titulo.click();
    p.exigir(titulo.ariaExpanded === 'false' && !p.$('live-body').checkVisibility() && view.liveFold === 'folded',
        'se pliega');
    titulo.click();
    p.$('live-close').click();
    p.exigir(!view.live && !p.$('live-data').checked && !p.$('live').checkVisibility(), 'se cierra');
    p.cambiar('live-data', true);
    p.cuadros(1);
    p.exigir(p.$('live-body').checkVisibility(), 'y vuelve');

    const svg = document.querySelector('.shape-chart svg'), caja = svg.getBoundingClientRect();
    const lugares = () => [...document.querySelectorAll('.shape-chart > :not(.shape-step)')].map((e) => {
        const {top, height} = e.getBoundingClientRect();
        return `${top} ${height}`;
    }).join();
    const quietos = lugares();
    for (const parte of [0.01, 0.3, 0.6, 0.9]) {
        svg.dispatchEvent(new PointerEvent('pointermove', {
            clientX: caja.left + parte * caja.width, clientY: caja.top + 5,
        }));
        p.cuadros(1);
        p.exigir(document.querySelectorAll('.shape-pointer[d]').length === 2 && textos()[0].includes('Paso '),
            `el puntero señala una muestra en los dos: ${textos()[0]}`);
        p.exigir(lugares() === quietos, 'al señalar, los gráficos no se corren de abajo del puntero');
        if (parte === 0.3) salida.senalado = p.foto();
    }
    svg.dispatchEvent(new PointerEvent('pointerleave'));

    p.cambiar('four', true);
    p.cuadros(2);
    const quieta = linea();
    p.cuadros(60);
    p.exigir(linea() === quieta, 'en 4D no se mide');
    p.cambiar('four', false);

    p.cargar('tangledCircle');
    p.cambiar('inertia', 0.98);
    p.cuadros(700);
    p.exigir(linea() !== quieta && textos()[1].includes('Nunca menos de 1.'), 'con otro nudo empieza de nuevo');
    p.exigir(session.measure().intact, 'el nudo es el mismo');
    return salida;
};
