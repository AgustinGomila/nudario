/** Nudos célticos en un celular: la ventana entra y los lugares se pueden tocar. */
export const ventana = [390, 844];

export default async (p) => {
    p.cuadros(5);
    p.$('celtic-open').click();
    const ventanita = p.$('celtic'), {width} = p.$('celtic-board').getBoundingClientRect();
    p.exigir(ventanita.scrollHeight <= ventanita.clientHeight && ventanita.scrollWidth <= ventanita.clientWidth,
        'entra en la pantalla');
    p.exigir(width > 260, `la grilla no queda chica: ${width}`);
    p.$('celtic-columns').value = '6';
    p.$('celtic-columns').dispatchEvent(new Event('input', {bubbles: true}));
    const lados = [...p.$('celtic-board').querySelectorAll('.switch')].map((e) => e.getBoundingClientRect().width);
    p.exigir(Math.min(...lados) >= 24, `los lugares se pueden tocar: ${Math.min(...lados)}`);
    p.$('celtic-board').querySelectorAll('.switch')[7].dispatchEvent(new MouseEvent('click', {bubbles: true}));
    return {estado: p.$('celtic-status').textContent};
};
