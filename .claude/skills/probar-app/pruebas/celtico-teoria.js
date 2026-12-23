/** Nudos célticos en la teoría: la cuenta de las cuerdas, los muros, y el enlace para verlo en 3D. */
export default async (p) => {
    const marco = document.createElement('iframe');
    marco.style.cssText = 'position: fixed; inset: 0; z-index: 9; width: 100%; height: 100%; border: 0';
    document.body.append(marco);
    await new Promise((listo) => {
        marco.onload = listo;
        marco.src = 'teoria.html';
    });
    const doc = marco.contentDocument, $ = (id) => doc.getElementById(id);
    const texto = () => $('theory-celtic-result').textContent, enlace = () => $('theory-celtic-open').hash;
    p.exigir(texto() === 'Sin muros, mcd(4, 3) = 1: 1 cuerda, 17 cruces.', texto());
    $('theory-celtic-board').querySelector('.switch').dispatchEvent(new MouseEvent('click', {bubbles: true}));
    p.exigir(texto().startsWith('Con 1 muro: ') && enlace().startsWith('#celtico-panel-4x3-1000'), texto());
    const conMuro = texto();
    doc.querySelector('input[name="theory-celtic-layout"][value="rueda"]').click();
    p.exigir(texto() === 'Sin muros, mcd(5, 2 · 2) = 1: 1 cuerda, 15 cruces.', texto());
    for (const ancho of ['360px', '100%']) {
        marco.style.width = ancho;
        const {scrollWidth, clientWidth} = doc.documentElement;
        p.exigir(scrollWidth <= clientWidth, `no se desborda con ${ancho}`);
    }
    $('theory-celtic-board').closest('.workbench').scrollIntoView();
    return {conMuro, enlace: enlace()};
};
