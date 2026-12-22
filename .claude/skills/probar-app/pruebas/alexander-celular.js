/** La ventana del polinomio en un celular. */
export const ventana = [390, 844];

export default async (p) => {
    p.cargar('stevedore');
    p.cuadros(150);
    p.$('alexander-open').click();
    const dialogo = p.$('alexander'), textos = {};
    for (const etapa of ['arcs', 'crossings', 'determinant', 'check', 'matrix']) {
        document.querySelector(`input[name="alexander-stage"][value="${etapa}"]`).click();
        p.exigir(dialogo.scrollWidth <= dialogo.clientWidth, `${etapa}: no se desborda a lo ancho`);
        p.exigir(p.$('alexander-next').getBoundingClientRect().bottom <= innerHeight, `${etapa}: los botones se ven`);
        textos[etapa] = p.$('alexander-body').textContent;
    }
    return textos;
};
