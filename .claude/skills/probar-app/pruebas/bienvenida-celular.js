/** La bienvenida y los recorridos en un celular: el cartel y la hoja se turnan. */
export const ventana = [360, 640];
export const conBienvenida = true;

export default async (p) => {
    const visible = (id) => p.$(id).checkVisibility();
    const entra = (texto) => {
        p.cuadros(2);
        const raiz = document.documentElement;
        p.exigir(raiz.scrollWidth <= innerWidth && raiz.scrollHeight <= innerHeight, `${texto}: no se desborda`);
        p.exigir(p.app.renderer.canvas.clientHeight >= 180, `${texto}: el nudo se ve (${p.app.renderer.canvas.clientHeight} px)`);
    };
    p.exigir(visible('welcome') && !visible('panel'), 'la bienvenida, sin la hoja');
    entra('bienvenida');
    p.$('topic-shape-tab').click();
    p.exigir(!visible('welcome') && visible('panel'), 'un tema muestra la hoja en su lugar');
    p.$('panel-hide').click();
    p.exigir(visible('welcome'), 'y al esconderla vuelve');
    p.$('welcome-close').click();
    p.exigir(!visible('welcome') && visible('panel'), 'al cerrarla quedan las opciones');
    p.$('topic-knots-tab').click();
    for (let n = 0; n < 4; n++) {
        document.querySelectorAll('#tours button')[n].click();
        p.exigir(!visible('panel'), 'la hoja le deja el lugar');
        while (visible('tour')) {
            const cartel = p.$('tour');
            entra(p.$('tour-title').textContent);
            p.exigir(cartel.scrollHeight <= cartel.clientHeight + 1, `${p.$('tour-count').textContent}: el texto entra`);
            p.$('tour-next').click();
        }
        p.exigir(visible('panel'), 'al terminar vuelven las opciones');
    }
    document.querySelectorAll('#tours button')[0].click();
    p.cuadros(60);
};
