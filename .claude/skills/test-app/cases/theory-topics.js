/** Los temas de la teoría de a uno: el índice, los botones del final, los enlaces directos, «Atrás» y el celular. */
export default async (p) => {
    const frameElement = await p.openPage('theory.html');
    let doc = frameElement.contentDocument;
    const $ = (id) => doc.getElementById(id);
    const topics = [...doc.querySelectorAll('main > section')].map(({id}) => id);
    const shown = () => topics.filter((id) => $(id).checkVisibility()).join();
    const current = () => [...doc.querySelectorAll('#theory-index [aria-current]')].map(({hash}) => hash).join();
    const isAt = (id) => p.until(() => shown() === id && current() === `#${id}`,
        () => `${id}: ${shown()} ${current()}`);

    await isAt(topics[0]);
    p.expect(doc.querySelector('.intro').checkVisibility(), 'el primero, con la presentación');
    p.expect(!$('theory-previous').checkVisibility({visibilityProperty: true}), 'antes del primero no hay nada');
    // Con los botones se recorren todos
    for (const [k, id] of topics.entries()) {
        await isAt(id);
        p.expect(doc.title.startsWith($(id).querySelector('h2').textContent), doc.title);
        if (k === topics.length - 1) break;
        $('theory-next').scrollIntoView();
        $('theory-next').click();
        await isAt(topics[k + 1]);
        const {top} = $(topics[k + 1]).getBoundingClientRect();
        p.expect(top >= 0 && top < 60, `${topics[k + 1]} empieza arriba: ${top}`);
        p.expect(doc.activeElement === $(topics[k + 1]).querySelector('h2'), 'con el foco en su título');
    }
    p.expect(!$('theory-next').checkVisibility({visibilityProperty: true}), 'después del último no hay nada');
    const last = doc.querySelector('#theory-index [aria-current]').getBoundingClientRect();
    p.expect(last.top >= 0 && last.bottom <= doc.documentElement.clientHeight + 1, 'el índice acompaña');
    $('theory-previous').click();
    await isAt(topics.at(-2));
    p.expect(!doc.querySelector('.intro').checkVisibility(), 'la presentación, solo al comienzo');
    frameElement.contentWindow.history.back();
    await isAt(topics.at(-1));

    // Con un enlace directo, y con uno que no existe
    await p.openPage('theory.html?direct#seifert', frameElement);
    doc = frameElement.contentDocument;
    await isAt('seifert');
    await p.openPage('theory.html?unknown#nothing', frameElement);
    doc = frameElement.contentDocument;
    await isAt(topics[0]);

    // A la izquierda, y en el celular arriba y plegado
    const index = () => $('theory-index').getBoundingClientRect(),
        main = () => doc.querySelector('main').getBoundingClientRect();
    p.expect(index().right < main().left && $('theory-index').open, 'el índice está a la izquierda');
    frameElement.style.width = '390px';
    await p.until(() => !$('theory-index').open, 'se pliega');
    p.expect(index().bottom <= main().top, 'y queda arriba');
    doc.querySelector('#theory-index summary').click();
    doc.querySelector('#theory-index a[href="#perko"]').click();
    await isAt('perko');
    p.expect(!$('theory-index').open, 'al elegir se vuelve a plegar');
    frameElement.style.width = '100%';
    await p.until(() => $('theory-index').open, 'al costado se abre');
    await p.openTopic(frameElement, 'linking');
    return {topics: topics.length};
};
