/** Nudos decorativos: cada uno como se lo dibuja y ya suelto, los controles, el celular y los enlaces a la app. */
/** Los que tienen puntas. */
const ENDED = ['stafford', 'savoy', 'cloverleaf', 'pan-chang', 'monkeys-fist', 'true-lovers'];

export default async (p) => {
    const frameElement = await p.openPage('decorative-knots.html');
    const doc = frameElement.contentDocument, $ = (id) => doc.getElementById(`decorative-${id}`);
    const advance = await p.freeze(frameElement.contentWindow), output = {};
    p.expect($('error').hidden, 'la página muestra el nudo');
    const choose = (knot) => doc.querySelector(`input[name="decorative-knot"][value="${knot}"]`).click();
    const fits = (where) => p.expect(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth,
        `no se desborda: ${where}`);
    for (const {value} of doc.querySelectorAll('input[name="decorative-knot"]')) {
        choose(value);
        advance(1);
        p.expect($('state').textContent === 'Con su forma de siempre', `${value}: empieza dibujado`);
        p.expect($('turks-head').hidden === (value !== 'turks-head'), `${value}: los controles que le tocan`);
        $('release').click();
        advance(1);
        const hasEnds = ENDED.includes(value);
        p.expect($('state').textContent === (hasEnds ? 'Se unen las puntas' : 'Se acomoda solo'), `${value}: suelto`);
        advance(120);
        p.expect($('state').textContent !== 'Se unen las puntas', `${value}: ya se unieron`);
        output[value] = [$('name').textContent, $('detail').textContent, $('known-link').textContent];
        // Los más enredados no entran en un dibujo del simulador
        p.expect($('open').hidden === ['pan-chang', 'monkeys-fist', 'isfahan'].includes(value),
            `${value}: el enlace al simulador`);
        fits(value);
    }
    choose('turks-head');
    $('release').click();
    $('release').click();
    p.expect($('state').textContent === 'Con su forma de siempre', 'vuelve al dibujo');
    for (const [id, value] of [['leads', 5], ['bights', 8]]) {
        $(id).value = value;
        $(id).dispatchEvent(new Event('input'));
    }
    p.expect($('known').hidden && $('weave').textContent.startsWith('5 × 8: 32 cruces y 1 cuerda.'),
        'fuera de las tablas');
    advance(2);
    frameElement.style.width = '360px';
    advance(2);
    fits('en el celular');

    // Desde la app: el dibujo se abre en el simulador
    document.querySelector('#topic-knots a[href="decorative-knots.html"]').click();
    const link = () => p.openFrame?.contentDocument?.getElementById('decorative-open');
    await p.until(() => link()?.hash.startsWith('#drawing-'), 'la página está lista');
    p.expect(location.hash === '#decorative-knots', 'la dirección lo dice');
    link().click();
    await p.until(() => location.hash.startsWith('#drawing-') && p.app.session.entry.symbol === '3₁',
        'se abre la triqueta');
    return output;
};
