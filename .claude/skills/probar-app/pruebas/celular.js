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
    p.exigir(botones.top > lienzo.top && botones.bottom <= lienzo.bottom, 'los botones, sobre el dibujo');
    const sinChoques = () => {
        const cajas = ['.toolbar', '.status'].map((s) => document.querySelector(s).getBoundingClientRect());
        for (const cartel of document.querySelectorAll('#wall-labels > span:not([hidden])')) {
            const {left, right, top, bottom} = cartel.getBoundingClientRect();
            p.exigir(cajas.every((caja) => (
                right <= caja.left || left >= caja.right || bottom <= caja.top || top >= caja.bottom
            )), `el cartel «${cartel.textContent}» no choca con lo de abajo`);
        }
    };
    sinChoques();
    p.exigir(barra.getBoundingClientRect().bottom <= innerHeight && raiz.scrollHeight <= innerHeight,
        'los temas, abajo y a la vista');
    // Con todo prendido, nada tapa el nudo ni se corta
    p.cargar('whitehead');
    for (const id of ['auto-rotate', 'color-arcs', 'signs', 'moves', 'seifert']) p.cambiar(id, true);
    p.cuadros(40);
    const dibujo = p.app.renderer.canvas.getBoundingClientRect(), etiquetas = p.$('layers');
    p.exigir(document.querySelector('.caption').getBoundingClientRect().bottom <= dibujo.top + 1,
        'el nombre y las etiquetas no tapan el dibujo');
    p.exigir(etiquetas.scrollWidth > etiquetas.clientWidth && etiquetas.clientHeight < 45, 'etiquetas en un renglón');
    p.exigir(raiz.scrollWidth <= innerWidth && dibujo.height > 220, `el nudo tiene lugar: ${dibujo.height} px`);
    for (const cartel of document.querySelectorAll('#wall-labels > span:not([hidden])')) {
        const {left, right, top, bottom} = cartel.getBoundingClientRect();
        p.exigir(left >= -1 && right <= innerWidth + 1 && top >= dibujo.top - 1 && bottom <= dibujo.bottom + 1,
            `el cartel «${cartel.textContent}» entra entero`);
    }
    sinChoques();
    for (const id of ['auto-rotate', 'signs', 'moves', 'seifert']) p.cambiar(id, false);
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
