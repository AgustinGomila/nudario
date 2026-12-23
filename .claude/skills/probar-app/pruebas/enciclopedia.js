/** Catálogo: las categorías, los filtros, cada agrupación, una ficha abierta, el celular, y abrir uno en la app. */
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
    const dibujadas = async (donde) => {
        for (let k = 0; k < 200 && !todas(); k++) await new Promise((r) => setTimeout(r, 50));
        p.exigir(todas(), `todas tienen su dibujo: ${donde}`);
    };
    await dibujadas('nudos');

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
    const categoria = (valor) => doc.querySelector(`input[value="${valor}"]`).click();
    for (const {value} of doc.querySelectorAll('input[name="encyclopedia-kind"]')) {
        categoria(value);
        await dibujadas(value);
        salida.grupos[value] = fichas().length;
        entra(value);
    }

    const filtrar = (nombre, valor) => {
        const lista = doc.querySelector(`#encyclopedia-filters select[name="${nombre}"]`);
        lista.value = valor;
        lista.dispatchEvent(new Event('change'));
    };
    categoria('knots');
    p.exigir($('reset').disabled, 'sin filtros no hay nada que quitar');
    filtrar('crossings', '10');
    filtrar('alternating', '1');
    p.exigir(fichas().length === 42, 'los 42 no alternantes de diez cruces');
    filtrar('mirror', '0');
    p.exigir(fichas().length === 0, 'ninguno de ellos es igual a su espejo');
    salida.ninguno = $('count').textContent;
    $('reset').click();
    filtrar('prime', '0');
    p.exigir(fichas().length === 249, 'los 249 primos');
    filtrar('prime', '1');
    p.exigir(fichas().length === 42, 'los 42 compuestos');
    $('reset').click();
    p.exigir(fichas().length === 292 && doc.activeElement.name === 'crossings', 'se quitan los filtros');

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
    categoria('links');
    entra('enlaces en el celular');
    abrir('6³₂');
    marco.style.width = '100%';
    categoria('tori');
    abrir('T(3, 4)');
    categoria('knots');
    abrir('10₁₂₃');
    abrir('3₁ + 3₁*');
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
