/** Presentación de arcos: en los datos del nudo, al desatarlo y al cambiar de nudo, y en la teoría. */
export default async (p) => {
    const count = () => p.$('measure-arcs').textContent, drawing = p.$('arcs-drawing'), output = {};
    p.$('topic-data-tab').click();
    for (const id of ['tangledCircle', 'trefoil', 'figureEight', 'borromean']) {
        p.load(id);
        p.snapshot();
        const n = Number.parseInt(count(), 10), {width, height} = drawing.getBoundingClientRect();
        p.expect(drawing.querySelectorAll('path').length === 2 * n && width > 100 && height > 100, `${id} dibujado`);
        const colors = new Set([...drawing.querySelectorAll('path')].map((e) => getComputedStyle(e).stroke));
        output[id] = [count(), p.$('arcs-pairs').textContent, colors.size];
    }
    p.load('trefoil');
    p.$('untangle').click();
    p.snapshot();
    p.expect(p.$('arcs').hidden && count() === '—', 'desatándose no hay');
    p.$('untangle').click();
    p.snapshot();
    p.expect(!p.$('arcs').hidden && count() === '5 arcos', 'vuelve');

    const frameElement = await p.openPage('theory.html');
    await p.openTopic(frameElement, 'arcs');
    frameElement.style.width = '70%';   // los datos del nudo quedan a la vista
    const doc = frameElement.contentDocument;
    output.theory = [...doc.querySelectorAll('#theory-arcs figcaption')].map((e) => e.textContent);
    p.expect(output.theory.length === 3, 'tres figuras');
    frameElement.style.width = '390px';
    p.expect(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth, 'no se desborda en el celular');
    frameElement.style.width = '70%';
    p.$('arcs').scrollIntoView();
    doc.getElementById('arcs').scrollIntoView();
    return output;
};
