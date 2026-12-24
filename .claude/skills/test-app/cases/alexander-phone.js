/** La ventana del polinomio en un celular. */
export const viewport = [390, 844];

export default async (p) => {
    p.load('stevedore');
    p.frames(150);
    p.$('alexander-open').click();
    const dialog = p.$('alexander'), texts = {};
    for (const stage of ['arcs', 'crossings', 'determinant', 'check', 'matrix']) {
        document.querySelector(`input[name="alexander-stage"][value="${stage}"]`).click();
        p.expect(dialog.scrollWidth <= dialog.clientWidth, `${stage}: no se desborda a lo ancho`);
        p.expect(p.$('alexander-next').getBoundingClientRect().bottom <= innerHeight, `${stage}: los botones se ven`);
        texts[stage] = p.$('alexander-body').textContent;
    }
    return texts;
};
