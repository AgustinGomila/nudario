/** Desatar en 4D: color por altura, el nudo deja de serlo, y vuelta al de antes. */
export default async (p) => {
    const {session} = p.app;
    p.cargar('trefoil');
    p.cuadros(100);
    p.exigir(p.$('height-scale').hidden, 'sin desatar no hay escala de alturas');
    const antes = session.knot.positions.slice();
    p.cambiar('untangle', true);
    p.cuadros(8);
    p.exigir(!p.$('height-scale').hidden && p.$('phase').textContent === 'Desatándose en 4D', 'lo dice el estado');
    const salida = {subiendo: p.foto()};
    p.cuadros(120);
    salida.arriba = p.foto();
    p.exigir(p.$('measure-intact').textContent === 'No: en 4D se desató', 'ya no es el mismo');
    p.cambiar('seifert', true);
    p.cuadros(500);
    salida.desatado = p.foto();
    p.exigir(p.$('phase').textContent === 'Desatado en 4D' && p.$('measure-polynomial').textContent === '1', 'termina');
    p.exigir(p.$('seifert-shape').textContent.includes('género 0'), 'su superficie es un disco');

    p.cambiar('four', true);
    p.cuadros(1);
    p.exigir(!p.$('untangle').checked && session.untangler === null, 'girar en 4D lo apaga');
    p.cambiar('four', false);
    p.cuadros(1);
    p.exigir(session.knot.positions.length === antes.length && p.$('height-scale').hidden, 'vuelve el nudo de antes');

    p.cambiar('seifert', false);
    p.cargar('borromean');
    p.cambiar('untangle', true);
    p.cuadros(20);
    salida.borromeos = p.foto();
    p.cuadros(500);
    salida.sueltos = p.foto();
    p.exigir(p.$('phase').textContent === 'Desatado en 4D', 'los enlaces también se sueltan');
    return salida;
};
