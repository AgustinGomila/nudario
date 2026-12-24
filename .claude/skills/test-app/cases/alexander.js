/** Polinomio de Alexander paso a paso: todas las etapas de un nudo, un enlace y un círculo. */
export default async (p) => {
    const output = {}, body = p.$('alexander-body'), dialog = p.$('alexander');
    for (const [id, frames] of [['tangledCircle', 0], ['whitehead', 150], ['figureEight', 150]]) {
        p.load(id);
        p.frames(frames);
        const expected = p.snapshot().data['Polinomio de Alexander'];
        p.$('alexander-open').click();
        p.expect(dialog.open, 'se abre la ventana');
        const texts = [];
        for (let step = 0; step < 100; step++) {
            texts.push(body.textContent);
            p.expect(dialog.scrollWidth <= dialog.clientWidth, 'la ventana no se desborda a lo ancho');
            if (p.$('alexander-next').disabled) break;
            p.$('alexander-next').click();
        }
        const [determinant, check] = texts.slice(-2);
        p.expect(determinant.includes(`Δ(t) = ${expected}`), `${id}: da ${expected}`);
        p.expect(check.split(expected).length > 3, `${id}: igual desde los tres ejes`);
        output[id] = texts;
        p.$('alexander-close').click();
    }
    // La captura queda en el segundo cruce
    p.$('alexander-open').click();
    document.querySelector('input[name="alexander-stage"][value="crossings"]').click();
    p.$('alexander-next').click();
    const before = p.app.session.relaxing;
    p.$('alexander-next').dispatchEvent(new KeyboardEvent('keydown', {key: ' ', bubbles: true}));
    p.expect(p.app.session.relaxing === before, 'las teclas de la ventana no pausan el nudo');
    return output;
};
