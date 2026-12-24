/** Tema oscuro: se aplica al instante en el panel y en el dibujo, y queda guardado. */
export default async (p) => {
    p.load('borromean');
    p.change('signs', true);
    p.frames(80);
    const light = p.snapshot();
    document.querySelector('input[name="theme"][value="dark"]').click();
    const dark = p.snapshot();
    p.expect(light.drawing !== dark.drawing, 'el dibujo cambia con el tema');
    p.expect(localStorage.getItem('nudario-theme') === 'dark', 'la elección queda guardada');
    return {light, dark, background: getComputedStyle(document.body).backgroundColor};
};
