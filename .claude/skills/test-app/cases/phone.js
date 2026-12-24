/** Pantalla de celular: el nudo arriba, la hoja con las opciones y los temas abajo. */
export const viewport = [390, 844];

export default async (p) => {
    p.load('trefoil');
    p.change('color-arcs', true);
    p.frames(80);
    const snapshot = p.snapshot(), root = document.documentElement;
    p.expect(root.scrollWidth <= innerWidth, 'la página no se desborda a lo ancho');
    p.expect(p.app.renderer.canvas.clientWidth === root.clientWidth, 'el nudo ocupa todo el ancho');
    const bar = document.querySelector('#topics');
    p.expect(bar.scrollWidth <= bar.clientWidth, 'entran todos los temas');
    const canvas = p.app.renderer.canvas.getBoundingClientRect();
    const buttons = document.querySelector('.toolbar').getBoundingClientRect();
    p.expect(buttons.top > canvas.top && buttons.bottom <= canvas.bottom, 'los botones, sobre el dibujo');
    const noOverlaps = () => {
        const boxes = ['.toolbar', '.status'].map((s) => document.querySelector(s).getBoundingClientRect());
        for (const label of document.querySelectorAll('#wall-labels > span:not([hidden])')) {
            const {left, right, top, bottom} = label.getBoundingClientRect();
            p.expect(boxes.every((box) => (
                right <= box.left || left >= box.right || bottom <= box.top || top >= box.bottom
            )), `el cartel «${label.textContent}» no choca con lo de abajo`);
        }
    };
    noOverlaps();
    p.expect(bar.getBoundingClientRect().bottom <= innerHeight && root.scrollHeight <= innerHeight,
        'los temas, abajo y a la vista');
    // Con todo prendido, nada tapa el nudo ni se corta
    p.load('whitehead');
    for (const id of ['auto-rotate', 'color-arcs', 'signs', 'moves', 'seifert']) p.change(id, true);
    p.frames(40);
    const drawing = p.app.renderer.canvas.getBoundingClientRect(), labels = p.$('layers');
    p.expect(document.querySelector('.caption').getBoundingClientRect().bottom <= drawing.top + 1,
        'el nombre y las etiquetas no tapan el dibujo');
    p.expect(labels.scrollWidth > labels.clientWidth && labels.clientHeight < 45, 'etiquetas en un renglón');
    p.expect(root.scrollWidth <= innerWidth && drawing.height > 220, `el nudo tiene lugar: ${drawing.height} px`);
    for (const label of document.querySelectorAll('#wall-labels > span:not([hidden])')) {
        const {left, right, top, bottom} = label.getBoundingClientRect();
        p.expect(left >= -1 && right <= innerWidth + 1 && top >= drawing.top - 1 && bottom <= drawing.bottom + 1,
            `el cartel «${label.textContent}» entra entero`);
    }
    noOverlaps();
    for (const id of ['auto-rotate', 'signs', 'moves', 'seifert']) p.change(id, false);
    // La hoja se esconde y le deja el lugar al nudo
    const panel = p.$('panel'), height = p.app.renderer.canvas.clientHeight;
    const grows = () => p.app.renderer.canvas.clientHeight > height + 100;
    p.$('panel-hide').click();
    p.expect(!panel.checkVisibility() && grows(), 'la manija la esconde');
    p.$('topic-surface-tab').click();
    p.expect(panel.checkVisibility() && !grows() && p.$('seifert').checkVisibility(), 'elegir un tema la muestra');
    p.$('topic-surface-tab').click();
    p.expect(!panel.checkVisibility(), 'tocar el tema abierto la esconde');
    p.$('topic-diagrams-tab').click();
    p.frames(1);
    return snapshot;
};
