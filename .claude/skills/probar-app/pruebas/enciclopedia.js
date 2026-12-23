/** Enciclopedia: cada clasificación, una ficha abierta, el celular, y abrir uno en la app. */
export default async (p) => {
    const marco = document.createElement('iframe');
    marco.style.cssText = 'position: fixed; inset: 0; z-index: 9; width: 100%; height: 100%; border: 0';
    document.body.append(marco);
    await new Promise((listo) => {
        marco.onload = listo;
        marco.src = 'enciclopedia.html';
    });
    const doc = marco.contentDocument, $ = (id) => doc.getElementById(`encyclopedia-${id}`);
    p.exigir($('error').hidden, 'la página arma sus fichas');
    const pintada = (canvas) => canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
        .some((v) => v);
    const fichas = () => [...doc.querySelectorAll('.cards .card')];
    // Recién abierta, la última todavía no se relajó: su ficha tiene que mostrar el dibujo igual
    fichas().at(-1).click();
    p.exigir(pintada($('detail-drawing')), 'una ficha abierta enseguida ya tiene su dibujo');
    $('detail-close').click();
    const todas = () => fichas().every((ficha) => pintada(ficha.querySelector('canvas')));
    for (let k = 0; k < 200 && !todas(); k++) await new Promise((r) => setTimeout(r, 50));
    p.exigir(todas(), 'todas tienen su dibujo');

    const clasificar = (valor) => {
        $('grouping').value = valor;
        $('grouping').dispatchEvent(new Event('change'));
    };
    const entra = (donde) => p.exigir(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth,
        `no se desborda: ${donde}`);
    const salida = {grupos: {}, fichas: {}};
    for (const {value} of $('grouping').options) {
        clasificar(value);
        salida.grupos[value] = [...doc.querySelectorAll('section h2')].map((titulo) => titulo.textContent);
        entra(value);
    }
    clasificar('crossings');
    for (const opcion of doc.querySelectorAll('input[name="encyclopedia-kind"]')) {
        opcion.click();
        salida.grupos[opcion.value] = fichas().length;
    }
    doc.querySelector('input[value="all"]').click();

    const abrir = (simbolo) => {
        fichas().find((ficha) => ficha.querySelector('strong').textContent === simbolo).click();
        p.exigir($('detail').open && pintada($('detail-drawing')), `se abre la ficha de ${simbolo}`);
        p.exigir($('detail').scrollWidth <= $('detail').clientWidth, `entra la ficha de ${simbolo}`);
        salida.fichas[simbolo] = $('detail-data').innerText;
        const {hash} = new URL($('detail-open').href);
        $('detail-close').click();
        return hash;
    };
    marco.style.width = '390px';
    entra('celular');
    abrir('6³₂');
    marco.style.width = '100%';
    const direccion = abrir('8₁₈');

    // La dirección de la ficha abre ese nudo en la app
    const cambio = new Promise((listo) => addEventListener('hashchange', listo, {once: true}));
    location.hash = direccion;
    await cambio;
    salida.app = p.foto();
    delete salida.app.dibujo;
    p.exigir(salida.app.nudo.includes('8₁₈'), 'la app abre el nudo elegido');
    return salida;
};
