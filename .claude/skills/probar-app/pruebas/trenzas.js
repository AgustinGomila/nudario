/** El banco de trenzas de la teoría: agregar, invertir y sacar cruces, y ver la trenza cerrada en 3D. */
export default async (p) => {
    document.querySelector('.topbar a[href="teoria.html"]').click();
    const marco = () => p.$('overlay').querySelector('iframe:not([hidden])');
    const $ = (id) => marco()?.contentDocument?.getElementById(`theory-braid-${id}`);
    for (let k = 0; k < 200 && !$('result')?.textContent; k++) await new Promise((r) => setTimeout(r, 30));
    const doc = marco().contentDocument, texto = () => $('result').textContent;
    const boton = (letra) => [...$('letters').children].find((b) => b.textContent === letra);
    const cruces = () => [...$('board').querySelectorAll('.switch')];
    const salida = {comienzo: texto()};
    boton('σ₂⁻¹').click();
    p.exigir(texto().includes('4₁') && $('open').hash === '#trenza-3-aBaB', `es el ocho: ${texto()}`);
    cruces()[1].dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true}));
    cruces()[3].dispatchEvent(new MouseEvent('click', {bubbles: true}));
    p.exigir($('open').hash === '#trenza-3-abab', 'tocar un cruce lo invierte');
    salida.trebol = texto();
    $('undo').click();
    p.exigir(cruces().length === 3, 'saca el último');
    const mover = (valor) => {
        $('strands').value = valor;
        $('strands').dispatchEvent(new Event('input'));
    };
    mover(2);
    p.exigir($('letters').children.length === 2 && cruces().length === 2, 'con dos hebras hay un solo lugar');
    salida.dos = texto();
    $('clear').click();
    p.exigir($('open').hidden && $('clear').disabled, 'vacía');
    salida.vacia = texto();
    mover(5);
    for (const letra of ['σ₁', 'σ₂', 'σ₃', 'σ₄', 'σ₁', 'σ₂', 'σ₃', 'σ₄⁻¹', 'σ₁', 'σ₃']) boton(letra).click();
    p.exigir(boton('σ₁').disabled && cruces().length === 10, 'hasta diez cruces');
    salida.llena = texto();
    for (const ancho of ['360px', '']) {
        marco().style.width = ancho;
        const {scrollWidth, clientWidth} = doc.documentElement;
        p.exigir(scrollWidth <= clientWidth, `no se desborda con ${ancho || 'todo el ancho'}`);
    }
    const {hash} = $('open');
    $('open').click();
    p.exigir(!p.app.overlay.isOpen && location.hash === hash, 'se ve en 3D');
    return salida;
};
