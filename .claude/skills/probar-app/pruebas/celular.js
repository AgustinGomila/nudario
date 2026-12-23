/** Pantalla de celular: el nudo arriba, la hoja con las opciones y los temas abajo. */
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
    const lienzo = p.app.renderer.canvas.getBoundingClientRect();
    const botones = document.querySelector('.toolbar').getBoundingClientRect();
    p.exigir(botones.top >= lienzo.bottom && botones.bottom <= innerHeight, 'los botones se ven y no tapan el dibujo');
    p.exigir(barra.getBoundingClientRect().bottom <= innerHeight && raiz.scrollHeight <= innerHeight,
        'los temas, abajo y a la vista');
    // La hoja se esconde y le deja el lugar al nudo
    const panel = p.$('panel'), alto = p.app.renderer.canvas.clientHeight;
    const crece = () => p.app.renderer.canvas.clientHeight > alto + 100;
    p.$('panel-hide').click();
    p.exigir(!panel.checkVisibility() && crece(), 'la manija la esconde');
    p.$('topic-surface-tab').click();
    p.exigir(panel.checkVisibility() && !crece() && p.$('seifert').checkVisibility(), 'elegir un tema la muestra');
    p.$('topic-surface-tab').click();
    p.exigir(!panel.checkVisibility(), 'tocar el tema abierto la esconde');
    p.$('topic-diagrams-tab').click();
    p.cuadros(1);
    return foto;
};
