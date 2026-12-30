/** Nudos prácticos: cada nudo con la cuerda del comienzo, los controles, el celular, y la ventana sobre la app. */
export default async (p) => {
    const frameElement = await p.openPage('practical-knots.html');
    const doc = frameElement.contentDocument, $ = (id) => doc.getElementById(`practical-${id}`);
    p.expect($('error').hidden, 'la página muestra el nudo');
    const state = () => $('outcome').dataset.outcome;
    const until = (expected, text) => p.until(() => state() === expected,
        () => `${text}: ${expected}, y está ${state()}`, 30_000);
    const move = (id, value) => {
        $(id).value = value;
        $(id).dispatchEvent(new Event('input'));
    };
    const choose = (knot) => doc.querySelector(`input[name="practical-knot"][value="${knot}"]`).click();
    const fits = (where) => p.expect(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth,
        `no se desborda: ${where}`);
    const output = {};
    for (const [knot, final] of [['granny', 'loose'], ['turns', 'loose'], ['clove', 'holds']]) {
        choose(knot);
        await until('held', `${knot}, sostenido`);
        $('tail').click();
        await until(final, `${knot}, suelto`);
        output[knot] = [$('name').textContent, $('outcome').textContent, $('detail').textContent, $('tail').disabled,
            $('closed').hidden, $('stripe').hidden];
        fits(knot);
    }
    choose('prusik');
    await until('holds', 'prusik, con carga');
    $('tail').click();
    await until('slides', 'prusik, sin carga');
    output.prusik = [$('tail').textContent, $('detail').textContent];
    $('tail').click();
    await until('holds', 'prusik, cargado de nuevo');
    fits('prusik');
    choose('klemheist');
    await until('holds', 'klemheist, con carga');
    choose('taut-line');
    await until('holds', 'tensor, con carga');
    $('tail').click();
    await until('slides', 'tensor, sin carga');
    output.tautLine = [$('tail').textContent, $('detail').textContent];
    $('tail').click();
    await until('holds', 'tensor, cargado de nuevo');
    fits('tensor');
    choose('clove');
    await until('held', 'ballestrinque, de nuevo');
    $('tail').click();
    await until('holds', 'ballestrinque, suelto de nuevo');
    // Con la misma cuerda, pero resbalosa, el que aguantaba se suelta
    move('friction', 0);
    await until('loose', 'el ballestrinque, sin fricción');
    move('friction', 0.38);
    move('load', 0);
    $('restart').click();
    await until('rest', 'sin carga');
    frameElement.style.width = '360px';
    for (const knot of ['eight', 'bowline', 'butterfly', 'eight-loop', 'half-hitches', 'overhand', 'reef']) {
        choose(knot);
        fits(`${knot}, en el celular`);
    }
    output.closed = new URL($('closed-link').href).hash;
    frameElement.remove();

    // Desde la app: el enlace al nudo cerrado cierra la ventana y lo muestra
    document.querySelector('.topbar a[href="practical-knots.html"]').click();
    const link = () => p.openFrame?.contentDocument?.getElementById('practical-closed-link');
    await p.until(() => link()?.textContent, 'se abre la ventana');
    p.expect(location.hash === '#practical-knots', 'la dirección lo dice');
    link().click();
    p.expect(!p.app.overlay.isOpen && location.hash === output.closed, 'se ve el nudo cerrado en la app');
    return output;
};
