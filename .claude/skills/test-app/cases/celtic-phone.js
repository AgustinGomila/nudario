/** Nudos célticos en un celular: la ventana entra y los lugares se pueden tocar. */
export const viewport = [390, 844];

export default async (p) => {
    p.frames(5);
    p.$('celtic-open').click();
    const popup = p.$('celtic'), {width} = p.$('celtic-board').getBoundingClientRect();
    p.expect(popup.scrollHeight <= popup.clientHeight && popup.scrollWidth <= popup.clientWidth,
        'entra en la pantalla');
    p.expect(width > 260, `la grilla no queda chica: ${width}`);
    p.$('celtic-columns').value = '6';
    p.$('celtic-columns').dispatchEvent(new Event('input', {bubbles: true}));
    const sides = [...p.$('celtic-board').querySelectorAll('.switch')].map((e) => e.getBoundingClientRect().width);
    p.expect(Math.min(...sides) >= 24, `los lugares se pueden tocar: ${Math.min(...sides)}`);
    p.$('celtic-board').querySelectorAll('.switch')[7].dispatchEvent(new MouseEvent('click', {bubbles: true}));
    return {state: p.$('celtic-status').textContent};
};
