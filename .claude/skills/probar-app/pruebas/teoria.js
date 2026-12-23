/** Página de teoría: figuras, tablas y coloreo a mano, en pantalla ancha y de celular. */
export default async (p) => {
    const marco = document.createElement('iframe');
    marco.style.cssText = 'position: fixed; inset: 0; z-index: 9; width: 100%; height: 100%; border: 0';
    document.body.append(marco);
    await new Promise((listo) => {
        marco.onload = listo;
        marco.src = 'teoria.html';
    });
    const doc = marco.contentDocument, $ = (id) => doc.getElementById(id);
    p.exigir($('theory-error').hidden, 'la página arma sus figuras');
    const filas = (id) => [...$(id).rows].map((fila) => [...fila.cells].map((celda) => celda.textContent).join(' | '));
    const salida = {
        vistas: [...doc.querySelectorAll('#theory-views figcaption')].map((e) => e.textContent),
        enlaces: filas('theory-linking'), jones: filas('theory-jones'), catalogo: filas('theory-catalog'), coloreo: {},
        poste: filas('theory-capstan'),
        trenzas: [...doc.querySelectorAll('#theory-braids figcaption')].map((e) => e.textContent),
    };

    p.exigir(salida.trenzas.length === 3 && salida.poste.length === 5, 'trenzas y tabla del poste');

    const resultado = () => $('theory-coloring-result').textContent;
    const arcos = () => [...doc.querySelectorAll('.paintable .arc')];
    for (const opcion of doc.querySelectorAll('input[name="theory-knot"]')) {
        opcion.click();
        const textos = [resultado()];
        for (const arco of arcos()) {
            arco.dispatchEvent(new MouseEvent('click', {bubbles: true}));
            textos.push(resultado());
        }
        arcos()[0].dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true}));
        textos.push(resultado());
        $('theory-coloring-solve').click();
        textos.push(resultado());
        salida.coloreo[opcion.value] = textos;
    }

    // El arco elegido se señala con un contorno, y no con un recuadro que tape a los demás
    const contornos = () => arcos().map((arco) => arco.querySelector('.contour').checkVisibility());
    p.exigir(contornos().every((visible) => !visible), 'sin elegir, no hay contorno');
    arcos()[1].focus();
    p.exigir(contornos().join() === arcos().map((_, k) => k === 1).join(), 'solo el del arco elegido');
    p.exigir(marco.contentWindow.getComputedStyle(arcos()[1]).outlineStyle === 'none', 'sin recuadro');

    for (const ancho of ['390px', '100%']) {
        marco.style.width = ancho;
        const {scrollWidth, clientWidth} = doc.documentElement;
        p.exigir(scrollWidth <= clientWidth, `no se desborda con ${ancho}: ${scrollWidth} > ${clientWidth}`);
        // En el celular las tablas se desplazan; las fórmulas tienen que entrar siempre
        const enteros = doc.querySelectorAll(ancho === '100%' ? 'math[display], .scroll' : 'math[display]');
        for (const e of enteros) {
            p.exigir(e.scrollWidth <= e.clientWidth, `entra con ${ancho}: ${e.textContent.slice(0, 40)}`);
        }
    }
    $('theory-coloring-clear').click();
    doc.querySelector('input[value="trefoil"]').click();
    $('theory-coloring-solve').click();
    $('colores').scrollIntoView();
    return salida;
};
