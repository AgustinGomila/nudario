/** Nudos prácticos: cada nudo con la cuerda del comienzo, los controles, el celular, y la ventana sobre la app. */
export default async (p) => {
    const marco = await p.abrirPagina('nudos-practicos.html');
    const doc = marco.contentDocument, $ = (id) => doc.getElementById(`practical-${id}`);
    p.exigir($('error').hidden, 'la página muestra el nudo');
    const estado = () => $('outcome').dataset.outcome;
    const hasta = (esperado, texto) => p.hasta(() => estado() === esperado,
        () => `${texto}: ${esperado}, y está ${estado()}`, 30_000);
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
    const enlace = () => p.marcoAbierto?.contentDocument?.getElementById('practical-closed-link');
    await p.hasta(() => enlace()?.textContent, 'se abre la ventana');
    p.exigir(location.hash === '#nudos-practicos', 'la dirección lo dice');
    enlace().click();
    p.exigir(!p.app.overlay.isOpen && location.hash === salida.cerrado, 'se ve el nudo cerrado en la app');
    return salida;
};
