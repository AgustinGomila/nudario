/** El gráfico de la forma: baja mientras la cuerda se acomoda, empieza de nuevo con otro nudo y se puede recorrer. */
export default async (p) => {
    const {session} = p.app, output = {};
    const texts = () => [...document.querySelectorAll('.shape-chart')].map((e) => e.innerText.replace(/\s+/g, ' '));
    const line = () => document.querySelector('.shape-line').getAttribute('d');
    const value = () => parseFloat(document.querySelector('.shape-value').textContent.replace(',', '.'));
    p.load('threeTwist');
    p.frames(1);
    const before = value();
    p.frames(400);
    p.expect(value() < before / 2, `los cruces promedio bajan: ${before} → ${value()}`);
    p.expect(texts()[0].includes('Nunca menos de 5.') && texts()[1].includes('Siempre más de 2.'), texts().join());

    // El cuadro: arriba a la derecha, se arrastra, se pliega y se cierra
    const frame = () => p.$('live').getBoundingClientRect(), canvas = p.$('stage').getBoundingClientRect();
    const title = p.$('live-title'), {view} = p.app;
    p.expect(Math.abs(frame().right - canvas.right + 16) < 1 && Math.abs(frame().top - canvas.top - 16) < 1,
        'empieza arriba a la derecha');
    output.above = p.snapshot();
    const pointer = (type, x, y) => title.dispatchEvent(new PointerEvent(type, {
        clientX: x, clientY: y, isPrimary: true, pointerId: 1, bubbles: true, cancelable: true,
    }));
    title.setPointerCapture = () => {
    };
    const beforeMoving = frame();
    pointer('pointerdown', 900, 100);
    pointer('pointermove', 800, 150);
    pointer('pointerup', 800, 150);
    title.click();
    p.expect(Math.abs(beforeMoving.left - frame().left - 100) < 1 && Math.abs(frame().top - beforeMoving.top - 50) < 1
        && title.ariaExpanded === 'true', 'sigue al puntero, y no se pliega al soltarlo');
    pointer('pointerdown', 800, 150);
    pointer('pointermove', -5000, 5000);
    pointer('pointerup', -5000, 5000);
    title.click();
    p.expect(frame().left >= canvas.left && frame().bottom <= canvas.bottom && view.liveX === 0 && view.liveY === 1,
        'no se va del dibujo');
    title.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowRight', bubbles: true, cancelable: true}));
    p.expect(view.liveX === 0.1, 'con las flechas también se mueve');
    title.click();
    p.expect(title.ariaExpanded === 'false' && !p.$('live-body').checkVisibility() && view.liveFold === 'folded',
        'se pliega');
    title.click();
    p.$('live-close').click();
    p.expect(!view.live && !p.$('live-data').checked && !p.$('live').checkVisibility(), 'se cierra');
    p.change('live-data', true);
    p.frames(1);
    p.expect(p.$('live-body').checkVisibility(), 'y vuelve');

    const svg = document.querySelector('.shape-chart svg'), box = svg.getBoundingClientRect();
    const places = () => [...document.querySelectorAll('.shape-chart > :not(.shape-step)')].map((e) => {
        const {top, height} = e.getBoundingClientRect();
        return `${top} ${height}`;
    }).join();
    const stillPlaces = places();
    for (const part of [0.01, 0.3, 0.6, 0.9]) {
        svg.dispatchEvent(new PointerEvent('pointermove', {
            clientX: box.left + part * box.width, clientY: box.top + 5,
        }));
        p.frames(1);
        p.expect(document.querySelectorAll('.shape-pointer[d]').length === 2 && texts()[0].includes('Paso '),
            `el puntero señala una muestra en los dos: ${texts()[0]}`);
        p.expect(places() === stillPlaces, 'al señalar, los gráficos no se corren de abajo del puntero');
        if (part === 0.3) output.highlighted = p.snapshot();
    }
    svg.dispatchEvent(new PointerEvent('pointerleave'));

    p.change('four', true);
    p.frames(2);
    const stillLine = line();
    p.frames(60);
    p.expect(line() === stillLine, 'en 4D no se mide');
    p.change('four', false);

    p.load('tangledCircle');
    p.change('inertia', 0.98);
    p.frames(700);
    p.expect(line() !== stillLine && texts()[1].includes('Nunca menos de 1.'), 'con otro nudo empieza de nuevo');
    p.expect(session.measure().intact, 'el nudo es el mismo');
    return output;
};
