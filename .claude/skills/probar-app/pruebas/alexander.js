/** Polinomio de Alexander paso a paso: todas las etapas de un nudo, un enlace y un círculo. */
export default async (p) => {
    const salida = {}, cuerpo = p.$('alexander-body'), dialogo = p.$('alexander');
    for (const [id, cuadros] of [['tangledCircle', 0], ['whitehead', 150], ['figureEight', 150]]) {
        p.cargar(id);
        p.cuadros(cuadros);
        const esperado = p.foto().datos['Polinomio de Alexander'];
        p.$('alexander-open').click();
        p.exigir(dialogo.open, 'se abre la ventana');
        const textos = [];
        for (let paso = 0; paso < 100; paso++) {
            textos.push(cuerpo.textContent);
            p.exigir(dialogo.scrollWidth <= dialogo.clientWidth, 'la ventana no se desborda a lo ancho');
            if (p.$('alexander-next').disabled) break;
            p.$('alexander-next').click();
        }
        const [determinante, comprobar] = textos.slice(-2);
        p.exigir(determinante.includes(`Δ(t) = ${esperado}`), `${id}: da ${esperado}`);
        p.exigir(comprobar.split(esperado).length > 3, `${id}: igual desde los tres ejes`);
        salida[id] = textos;
        p.$('alexander-close').click();
    }
    // La captura queda en el segundo cruce
    p.$('alexander-open').click();
    document.querySelector('input[name="alexander-stage"][value="crossings"]').click();
    p.$('alexander-next').click();
    const antes = p.app.session.relaxing;
    p.$('alexander-next').dispatchEvent(new KeyboardEvent('keydown', {key: ' ', bubbles: true}));
    p.exigir(p.app.session.relaxing === antes, 'las teclas de la ventana no pausan el nudo');
    return salida;
};
