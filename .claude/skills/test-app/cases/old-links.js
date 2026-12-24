/** Los enlaces viejos, con nombres en español: la página pasa a la de ahora, y el simulador traduce los suyos. */
export default async (p) => {
    const frameElement = document.createElement('iframe'), at = () => frameElement.contentWindow.location;
    for (const [old, page, hash] of [['teoria.html#relajacion', '/theory.html', '#relaxation'],
        ['en/teoria.html#colores', '/en/theory.html', '#colors'], ['en/juego.html', '/en/game.html', ''],
        ['nudos-practicos.html', '/practical-knots.html', ''], ['enciclopedia.html', '/encyclopedia.html', '']]) {
        await p.openPage(old, frameElement);
        await p.until(() => at().pathname === page && at().hash === hash, () => `${old} → ${at()}`);
    }
    await p.openPage('en/no-existe.html', frameElement);
    const doc = frameElement.contentDocument;
    await p.until(() => !doc.body.hidden, 'si no es ninguna, lo dice');
    p.expect([...doc.links].every(({pathname}) => /^\/(en\/)?index\.html$/.test(pathname)), 'y lleva al comienzo');
    frameElement.remove();

    location.hash = '#nudo-8-5';
    await p.until(() => location.hash === '#knot-8-5', 'el nudo');
    p.expect(p.app.session.entry.symbol === '8₅', p.app.session.entry.symbol);
    location.hash = '#teoria/seifert';
    await p.until(() => location.hash === '#theory/seifert' && p.app.overlay.isOpen, 'la sección');
};
