/** Pantalla de celular: el nudo arriba y el panel debajo, sin desbordes. */
export const ventana = [390, 844];

export default async (p) => {
    p.cargar('trefoil');
    p.cambiar('color-arcs', true);
    p.cuadros(80);
    const foto = p.foto(), raiz = document.documentElement;
    p.exigir(raiz.scrollWidth <= innerWidth, 'la página no se desborda a lo ancho');
    p.exigir(p.app.renderer.canvas.clientWidth === raiz.clientWidth, 'el nudo ocupa todo el ancho');
    const barra = document.querySelector('#topics');
    p.exigir(barra.scrollWidth <= barra.clientWidth, 'entran todos los temas');
    const lienzo = p.app.renderer.canvas.getBoundingClientRect(), botones = document.querySelector('.toolbar').getBoundingClientRect();
    p.exigir(botones.top >= lienzo.bottom && botones.bottom <= innerHeight, 'los botones se ven y no tapan el dibujo');
    return foto;
};
