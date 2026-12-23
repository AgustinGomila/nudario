/** El gráfico de la forma: baja mientras la cuerda se acomoda, empieza de nuevo con otro nudo y se puede recorrer. */
export default async (p) => {
    const {session} = p.app, salida = {};
    const textos = () => [...document.querySelectorAll('.shape-chart')].map((e) => e.innerText.replace(/\s+/g, ' '));
    const linea = () => document.querySelector('.shape-line').getAttribute('d');
    const valor = () => parseFloat(document.querySelector('.shape-value').textContent.replace(',', '.'));
    p.$('topic-motion-tab').click();
    p.cargar('threeTwist');
    p.cuadros(1);
    const antes = valor();
    p.cuadros(400);
    p.exigir(valor() < antes / 2, `los cruces promedio bajan: ${antes} → ${valor()}`);
    p.exigir(textos()[0].includes('Nunca menos de 5.') && textos()[1].includes('Siempre más de 2.'), textos().join());

    const svg = document.querySelector('.shape-chart svg'), caja = svg.getBoundingClientRect();
    svg.dispatchEvent(new PointerEvent('pointermove', {clientX: caja.left + 1, clientY: caja.top + 5}));
    p.cuadros(1);
    p.exigir(document.querySelectorAll('.shape-pointer[d]').length === 2 && textos()[0].includes('en el paso'),
        `el puntero señala una muestra en los dos: ${textos()[0]}`);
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
