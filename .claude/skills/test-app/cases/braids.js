/** El banco de trenzas de la teoría: agregar, invertir y sacar cruces, y ver la trenza cerrada en 3D. */
export default async (p) => {
    document.querySelector('.topbar a[href="theory.html"]').click();
    const $ = (id) => p.openFrame?.contentDocument?.getElementById(`theory-braid-${id}`);
    await p.until(() => $('result')?.textContent, 'carga');
    await p.openTopic(p.openFrame, 'braids');
    const doc = p.openFrame.contentDocument, text = () => $('result').textContent;
    const button = (letter) => [...$('letters').children].find((b) => b.textContent === letter);
    const crossings = () => [...$('board').querySelectorAll('.switch')];
    const output = {opening: text()};
    button('σ₂⁻¹').click();
    p.expect(text().includes('4₁') && $('open').hash === '#braid-3-aBaB', `es el ocho: ${text()}`);
    crossings()[1].dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true}));
    crossings()[3].dispatchEvent(new MouseEvent('click', {bubbles: true}));
    p.expect($('open').hash === '#braid-3-abab', 'tocar un cruce lo invierte');
    output.trefoil = text();
    $('undo').click();
    p.expect(crossings().length === 3, 'saca el último');
    const move = (value) => {
        $('strands').value = value;
        $('strands').dispatchEvent(new Event('input'));
    };
    move(2);
    p.expect($('letters').children.length === 2 && crossings().length === 2, 'con dos hebras hay un solo lugar');
    output.two = text();
    $('clear').click();
    p.expect($('open').hidden && $('clear').disabled, 'vacía');
    output.empty = text();
    move(5);
    for (const letter of ['σ₁', 'σ₂', 'σ₃', 'σ₄', 'σ₁', 'σ₂', 'σ₃', 'σ₄⁻¹', 'σ₁', 'σ₃']) button(letter).click();
    p.expect(button('σ₁').disabled && crossings().length === 10, 'hasta diez cruces');
    output.full = text();
    for (const width of ['360px', '']) {
        p.openFrame.style.width = width;
        const {scrollWidth, clientWidth} = doc.documentElement;
        p.expect(scrollWidth <= clientWidth, `no se desborda con ${width || 'todo el ancho'}`);
    }
    const {hash} = $('open');
    $('open').click();
    p.expect(!p.app.overlay.isOpen && location.hash === hash, 'se ve en 3D');
    return output;
};
