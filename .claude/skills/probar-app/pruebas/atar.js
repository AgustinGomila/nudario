/** Atar un nudo práctico paso a paso: los pasos, volver, cambiar de nudo, saltear, y cargarlo al terminar. */
export default async (p) => {
    const MAX_CUADROS = 4000, CUADROS_DEL_PASO = 440;
    const marco = document.createElement('iframe');
    marco.style.cssText = 'position: fixed; inset: 0; z-index: 9; width: 100%; height: 100%; border: 0';
    document.body.append(marco);
    const salida = {};
    let avanzar;
    for (const pagina of ['en/nudos-practicos.html', 'nudos-practicos.html']) {
        await new Promise((listo) => {
            marco.onload = listo;
            marco.src = pagina;
        });
        avanzar = await p.detener(marco.contentWindow);
        const doc = marco.contentDocument, $ = (id) => doc.getElementById(`practical-${id}`);
        const elegir = (nudo) => doc.querySelector(`input[name="practical-knot"][value="${nudo}"]`).click();
        const atando = () => $('trial').hidden && !$('tying').hidden;
        const probando = () => !$('trial').hidden && $('tying').hidden;
        const enUnRenglon = () => {
            for (const boton of doc.querySelectorAll('.trial-panel .actions button')) {
                if (boton.offsetParent) p.exigir(boton.offsetHeight < 50, `en un renglón: ${boton.textContent}`);
            }
            p.exigir(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth, 'no se desborda');
        };
        p.exigir(probando(), 'empieza en la prueba');
        for (const ancho of ['360px', '100%']) {
            marco.style.width = ancho;
            enUnRenglon();
            $('tie').click();
            p.exigir(atando() && doc.activeElement === $('step-next') && $('step-previous').disabled, 'se empieza');
            enUnRenglon();
            $('step-skip').click();
            p.exigir(probando(), 'se saltea');
        }
        elegir('as-de-guia');
        $('tie').click();
        const textos = [];
        for (let paso = 0; paso < 6; paso++) {
            textos.push(`${$('step').textContent}: ${$('step-text').textContent}`);
            if (paso < 5) $('step-next').click();
        }
        textos.push($('step-next').textContent);
        $('step-previous').click();
        p.exigir($('step').textContent === textos[4].split(':')[0], 'se puede volver');
        elegir('ocho');
        p.exigir(atando() && $('step-previous').disabled, 'al cambiar de nudo se ata el otro, desde el comienzo');
        for (let paso = 0; paso < 5; paso++) $('step-next').click();
        p.exigir(probando(), 'al final se lo carga');
        for (let k = 0; k < MAX_CUADROS && $('outcome').dataset.outcome !== 'held'; k++) avanzar();
        p.exigir($('outcome').dataset.outcome === 'held', 'cargado, se queda quieto');
        salida[pagina] = [...textos, $('name').textContent, $('outcome').textContent];
    }
    // Para la captura: el as de guía, por la mitad
    const doc = marco.contentDocument;
    doc.querySelector('input[value="as-de-guia"]').click();
    doc.getElementById('practical-tie').click();
    for (let paso = 0; paso < 3; paso++) doc.getElementById('practical-step-next').click();
    avanzar(CUADROS_DEL_PASO);
    return salida;
};
