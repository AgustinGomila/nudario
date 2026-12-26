/** Nudos célticos en la teoría: la cuenta de las cuerdas, los muros, y el enlace para verlo en 3D. */
export default async (p) => {
    const frameElement = await p.openPage('theory.html');
    await p.openTopic(frameElement, 'celtic');
    const doc = frameElement.contentDocument, $ = (id) => doc.getElementById(id);
    const text = () => $('theory-celtic-result').textContent, link = () => $('theory-celtic-open').hash;
    p.expect(text() === 'Sin muros, mcd(4, 3) = 1: 1 cuerda, 17 cruces.', text());
    $('theory-celtic-board').querySelector('.switch').dispatchEvent(new MouseEvent('click', {bubbles: true}));
    p.expect(text().startsWith('Con 1 muro: ') && link().startsWith('#celtic-panel-4x3-1000'), text());
    const withWall = text();
    doc.querySelector('input[name="theory-celtic-layout"][value="wheel"]').click();
    p.expect(text() === 'Sin muros, mcd(5, 2 · 2) = 1: 1 cuerda, 15 cruces.', text());
    for (const width of ['360px', '100%']) {
        frameElement.style.width = width;
        const {scrollWidth, clientWidth} = doc.documentElement;
        p.expect(scrollWidth <= clientWidth, `no se desborda con ${width}`);
    }
    $('theory-celtic-board').closest('.workbench').scrollIntoView();
    return {withWall, link: link()};
};
