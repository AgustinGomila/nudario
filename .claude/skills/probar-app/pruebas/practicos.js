/** Nudos prácticos: cada nudo con la cuerda del comienzo, los controles, el celular, y la ventana sobre la app. */
export default async (p) => {
    const marco = document.createElement('iframe');
    marco.style.cssText = 'position: fixed; inset: 0; z-index: 9; width: 100%; height: 100%; border: 0';
    document.body.append(marco);
    await new Promise((listo) => {
        marco.onload = listo;
        marco.src = 'nudos-practicos.html';
    });
    const doc = marco.contentDocument, $ = (id) => doc.getElementById(`practical-${id}`);
    p.exigir($('error').hidden, 'la página muestra el nudo');
    const estado = () => $('outcome').dataset.outcome;
    const hasta = async (esperado, texto) => {
        for (let k = 0; k < 400 && estado() !== esperado; k++) await new Promise((r) => setTimeout(r, 50));
        p.exigir(estado() === esperado, `${texto}: ${esperado}, y está ${estado()}`);
    };
    const mover = (id, valor) => {
        $(id).value = valor;
        $(id).dispatchEvent(new Event('input'));
    };
    const elegir = (nudo) => doc.querySelector(`input[name="practical-knot"][value="${nudo}"]`).click();
    const entra = (donde) => p.exigir(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth,
        `no se desborda: ${donde}`);
    const salida = {};
    for (const [nudo, final] of [['abuela', 'loose'], ['vueltas', 'loose'], ['ballestrinque', 'holds']]) {
        elegir(nudo);
        await hasta('held', `${nudo}, sostenido`);
        $('tail').click();
        await hasta(final, `${nudo}, suelto`);
        salida[nudo] = [$('name').textContent, $('outcome').textContent, $('detail').textContent, $('tail').disabled,
            $('closed').hidden, $('stripe').hidden];
        entra(nudo);
    }
    elegir('prusik');
    await hasta('holds', 'prusik, con carga');
    $('tail').click();
    await hasta('slides', 'prusik, sin carga');
    salida.prusik = [$('tail').textContent, $('detail').textContent];
    $('tail').click();
    await hasta('holds', 'prusik, cargado de nuevo');
    entra('prusik');
    elegir('ballestrinque');
    await hasta('held', 'ballestrinque, de nuevo');
    $('tail').click();
    await hasta('holds', 'ballestrinque, suelto de nuevo');
    // Con la misma cuerda, pero resbalosa, el que aguantaba se suelta
    mover('friction', 0);
    await hasta('loose', 'el ballestrinque, sin fricción');
    mover('friction', 0.38);
    mover('load', 0);
    $('restart').click();
    await hasta('rest', 'sin carga');
    marco.style.width = '360px';
    for (const nudo of ['ocho', 'as-de-guia', 'simple', 'llano']) {
        elegir(nudo);
        entra(`${nudo}, en el celular`);
    }
    salida.cerrado = new URL($('closed-link').href).hash;
    marco.remove();

    // Desde la app: el enlace al nudo cerrado cierra la ventana y lo muestra
    document.querySelector('.topbar a[href="nudos-practicos.html"]').click();
    const ventana = () => p.$('overlay').querySelector('iframe:not([hidden])')?.contentDocument;
    const enlace = () => ventana()?.getElementById('practical-closed-link');
    for (let k = 0; k < 200 && !enlace()?.textContent; k++) await new Promise((r) => setTimeout(r, 30));
    p.exigir(location.hash === '#nudos-practicos', 'la dirección lo dice');
    enlace().click();
    p.exigir(!p.app.overlay.isOpen && location.hash === salida.cerrado, 'se ve el nudo cerrado en la app');
    return salida;
};
