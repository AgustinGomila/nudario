/** Catálogo: las categorías, los filtros, cada agrupación, una ficha abierta, el celular, y abrir uno en la app. */
export default async (p) => {
    const frameElement = await p.openPage('encyclopedia.html');
    const doc = frameElement.contentDocument, $ = (id) => doc.getElementById(`encyclopedia-${id}`);
    p.expect($('error').hidden, 'la página arma sus fichas');
    const painted = (canvas) => canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
        .some((v) => v);
    const cards = () => [...doc.querySelectorAll('.cards .card')];
    // Recién abierta, la última todavía no se relajó: su ficha tiene que mostrar el dibujo igual
    cards().at(-1).click();
    p.expect(painted($('detail-drawing')), 'una ficha abierta enseguida ya tiene su dibujo');
    $('detail-close').click();
    const all = () => cards().every((card) => painted(card.querySelector('canvas')));
    // Son cientos, y se dibujan de a poco: un par de segundos, y mucho más con la máquina ocupada
    const drawn = (where) => p.until(all, `todas tienen su dibujo: ${where}`, 40_000);
    // Al bajar, las que quedan a la vista no esperan a las de más arriba
    const {defaultView} = doc;
    defaultView.scrollTo(0, doc.documentElement.scrollHeight);
    await p.until(() => cards().slice(-6).every((card) => painted(card.querySelector('canvas'))), 'se ven las últimas');
    defaultView.scrollTo(0, 0);
    await drawn('nudos');

    // Agrupar o filtrar por un invariante tarda más de un cuadro
    const settled = () => p.until(() => !$('count').textContent.endsWith('…'), 'se calculan los invariantes');
    const classify = (value) => {
        $('grouping').value = value;
        $('grouping').dispatchEvent(new Event('change'));
        return settled();
    };
    const fits = (where) => p.expect(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth,
        `no se desborda: ${where}`);
    const output = {groups: {}, cards: {}};
    for (const {value} of $('grouping').options) {
        await classify(value);
        output.groups[value] = [...doc.querySelectorAll('section h2')].map((title) => title.textContent);
        fits(value);
    }
    await classify('crossings');
    const category = (value) => doc.querySelector(`input[value="${value}"]`).click();
    for (const {value} of doc.querySelectorAll('input[name="encyclopedia-kind"]')) {
        category(value);
        await drawn(value);
        output.groups[value] = cards().length;
        fits(value);
    }

    const filter = (name, value) => {
        const list = doc.querySelector(`#encyclopedia-filters select[name="${name}"]`);
        list.value = value;
        list.dispatchEvent(new Event('change'));
        return settled();
    };
    category('knots');
    p.expect($('reset').disabled, 'sin filtros no hay nada que quitar');
    await filter('crossings', '10');
    await filter('alternating', '1');
    p.expect(cards().length === 42, 'los 42 no alternantes de diez cruces');
    await filter('mirror', '0');
    p.expect(cards().length === 0, 'ninguno de ellos es igual a su espejo');
    output.none = $('count').textContent;
    $('reset').click();
    await filter('prime', '0');
    p.expect(cards().length === 249, 'los 249 primos');
    await filter('prime', '1');
    p.expect(cards().length === 42, 'los 42 compuestos');
    $('reset').click();
    p.expect(cards().length === 292 && doc.activeElement.name === 'crossings', 'se quitan los filtros');

    const open = (symbol) => {
        cards().find((card) => card.querySelector('strong').textContent === symbol).click();
        p.expect($('detail').open && painted($('detail-drawing')), `se abre la ficha de ${symbol}`);
        p.expect($('detail').scrollWidth <= $('detail').clientWidth, `entra la ficha de ${symbol}`);
        output.cards[symbol] = $('detail-data').innerText;
        const {hash} = new URL($('detail-open').href);
        $('detail-close').click();
        return hash;
    };
    frameElement.style.width = '390px';
    fits('celular');
    category('links');
    fits('enlaces en el celular');
    open('6³₂');
    open('0⁵₁');
    frameElement.style.width = '100%';
    category('tori');
    open('T(3, 4)');
    open('T(2, 60)');
    category('knots');
    open('10₁₂₃');
    open('3₁ + 3₁*');
    const address = open('8₁₈');

    // La dirección de la ficha abre ese nudo en la app
    const change = new Promise((ready) => addEventListener('hashchange', ready, {once: true}));
    location.hash = address;
    await change;
    output.app = p.snapshot();
    delete output.app.drawing;
    p.expect(output.app.knot.includes('8₁₈'), 'la app abre el nudo elegido');
    return output;
};
