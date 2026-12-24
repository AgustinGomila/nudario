/** Desatar en 4D: color por altura, el nudo deja de serlo, y vuelta al de antes. */
export default async (p) => {
    const {session} = p.app;
    p.load('trefoil');
    p.frames(100);
    p.expect(p.$('height-scale').hidden, 'sin desatar no hay escala de alturas');
    const before = session.knot.positions.slice();
    p.change('untangle', true);
    p.frames(8);
    p.expect(!p.$('height-scale').hidden && p.$('phase').textContent === 'Desatándose en 4D', 'lo dice el estado');
    const output = {rising: p.snapshot()};
    p.frames(120);
    output.above = p.snapshot();
    p.expect(p.$('measure-intact').textContent === 'No: en 4D se desató', 'ya no es el mismo');
    p.change('seifert', true);
    p.frames(500);
    output.untied = p.snapshot();
    p.expect(p.$('phase').textContent === 'Desatado en 4D' && p.$('measure-polynomial').textContent === '1', 'termina');
    p.expect(p.$('seifert-shape').textContent.includes('género 0'), 'su superficie es un disco');

    p.change('four', true);
    p.frames(1);
    p.expect(!p.$('untangle').checked && session.untangler === null, 'girar en 4D lo apaga');
    p.change('four', false);
    p.frames(1);
    p.expect(session.knot.positions.length === before.length && p.$('height-scale').hidden, 'vuelve el nudo de antes');

    p.change('seifert', false);
    p.load('borromean');
    p.change('untangle', true);
    p.frames(20);
    output.borromean = p.snapshot();
    p.frames(500);
    output.loose = p.snapshot();
    p.expect(p.$('phase').textContent === 'Desatado en 4D', 'los enlaces también se sueltan');
    return output;
};
