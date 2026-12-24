/** La bienvenida, los recorridos y el dibujo en un celular chico: el cartel y la hoja se turnan. */
export const viewport = [360, 640];
export const withWelcome = true;

export default async (p) => {
    const visible = (id) => p.$(id).checkVisibility();
    const fits = (text) => {
        p.frames(2);
        const root = document.documentElement;
        p.expect(root.scrollWidth <= innerWidth && root.scrollHeight <= innerHeight, `${text}: no se desborda`);
        p.expect(p.app.renderer.canvas.clientHeight >= 180,
            `${text}: el nudo se ve (${p.app.renderer.canvas.clientHeight} px)`);
    };
    p.expect(visible('welcome') && !visible('panel'), 'la bienvenida, sin la hoja');
    fits('bienvenida');
    p.$('topic-motion-tab').click();
    p.expect(!visible('welcome') && visible('panel'), 'un tema muestra la hoja en su lugar');
    p.$('panel-hide').click();
    p.expect(visible('welcome'), 'y al esconderla vuelve');
    p.$('welcome-close').click();
    p.expect(!visible('welcome') && visible('panel'), 'al cerrarla quedan las opciones');
    p.$('topic-knots-tab').click();
    for (let n = 0; n < document.querySelectorAll('#tours button').length; n++) {
        document.querySelectorAll('#tours button')[n].click();
        p.expect(!visible('panel'), 'la hoja le deja el lugar');
        while (visible('tour')) {
            const label = p.$('tour');
            fits(p.$('tour-title').textContent);
            p.expect(label.scrollHeight <= label.clientHeight + 1,
                `${p.$('tour-count').textContent}: el texto entra`);
            p.$('tour-next').click();
        }
        p.expect(visible('panel'), 'al terminar vuelven las opciones');
    }
    // La ventana para dibujar
    p.$('drawing-open').click();
    const viewport = p.$('drawing'), frame = p.$('drawing-board').getBoundingClientRect();
    p.expect(Math.abs(frame.width - frame.height) < 1 && frame.width > 280,
        `cuadro de ${frame.width} × ${frame.height}`);
    p.expect(viewport.scrollHeight <= viewport.clientHeight && viewport.scrollWidth <= viewport.clientWidth,
        'entra entera');
    p.$('drawing-close').click();
    document.querySelectorAll('#tours button')[0].click();
    p.frames(60);
};
