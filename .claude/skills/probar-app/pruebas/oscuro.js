/** Tema oscuro: se aplica al instante en el panel y en el dibujo, y queda guardado. */
export default async (p) => {
    p.cargar('borromean');
    p.cambiar('signs', true);
    p.cuadros(80);
    const claro = p.foto();
    document.querySelector('input[name="theme"][value="dark"]').click();
    const oscuro = p.foto();
    p.exigir(claro.dibujo !== oscuro.dibujo, 'el dibujo cambia con el tema');
    p.exigir(localStorage.getItem('nudario-theme') === 'dark', 'la elección queda guardada');
    return {claro, oscuro, fondo: getComputedStyle(document.body).backgroundColor};
};
