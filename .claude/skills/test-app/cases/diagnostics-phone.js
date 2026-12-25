/** El diagnóstico en un celular: se prende desde la ayuda, que ahí se desliza, y la ventana entra en la pantalla. */
export const viewport = [390, 600];

export default async (p) => {
    p.load('trefoil');
    const help = p.$('help'), check = p.$('diagnostics-on');
    help.showPopover();
    p.expect(help.getBoundingClientRect().bottom <= innerHeight, 'la ayuda entra en la pantalla');
    check.scrollIntoView({block: 'end'});
    const {top, bottom} = check.getBoundingClientRect(), area = help.getBoundingClientRect();
    p.expect(top >= area.top && bottom <= area.bottom, 'se llega a la casilla');
    check.click();
    help.hidePopover();
    p.frames(5);
    if (!p.$('diagnostics-body').checkVisibility()) p.$('diagnostics-title').click();
    p.frames(5);
    const box = p.$('diagnostics').getBoundingClientRect();
    p.expect(box.left >= 0 && box.right <= innerWidth && box.bottom <= innerHeight, 'la ventana entra en la pantalla');
    p.expect(p.$('diagnostics-body').checkVisibility(), 'se abre');
    p.expect(p.$('diagnostics-download').checkVisibility(), 'con su botón');
    return {};
};
