/** Página de teoría: figuras, tablas y coloreo a mano, en pantalla ancha y de celular. */
export default async (p) => {
    const frameElement = await p.openPage('theory.html');
    const doc = frameElement.contentDocument, $ = (id) => doc.getElementById(id);
    p.expect($('theory-error').hidden, 'la página arma sus figuras');
    const rows = (id) => [...$(id).rows].map((row) => [...row.cells].map((cell) => cell.textContent).join(' | '));
    const output = {
        views: [...doc.querySelectorAll('#theory-views figcaption')].map((e) => e.textContent),
        links: rows('theory-linking'), jones: rows('theory-jones'), catalog: rows('theory-catalog'), coloring: {},
        post: rows('theory-capstan'),
        braids: [...doc.querySelectorAll('#theory-braids figcaption')].map((e) => e.textContent),
    };

    p.expect(output.braids.length === 3 && output.post.length === 5, 'trenzas y tabla del poste');

    await p.openTopic(frameElement, 'colors');
    const result = () => $('theory-coloring-result').textContent;
    const arcs = () => [...doc.querySelectorAll('#theory-coloring .arc')];
    for (const option of doc.querySelectorAll('input[name="theory-knot"]')) {
        option.click();
        const texts = [result()];
        for (const arc of arcs()) {
            arc.dispatchEvent(new MouseEvent('click', {bubbles: true}));
            texts.push(result());
        }
        arcs()[0].dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true}));
        texts.push(result());
        $('theory-coloring-solve').click();
        texts.push(result());
        output.coloring[option.value] = texts;
    }

    // El arco elegido se señala con un contorno, y no con un recuadro que tape a los demás
    const outlines = () => arcs().map((arc) => arc.querySelector('.contour').checkVisibility());
    p.expect(outlines().every((visible) => !visible), 'sin elegir, no hay contorno');
    arcs()[1].focus();
    p.expect(outlines().join() === arcs().map((_, k) => k === 1).join(), 'solo el del arco elegido');
    p.expect(frameElement.contentWindow.getComputedStyle(arcs()[1]).outlineStyle === 'none', 'sin recuadro');

    for (const {id} of doc.querySelectorAll('main > section')) {
        await p.openTopic(frameElement, id);
        for (const width of ['360px', '390px', '901px', '100%']) {
            frameElement.style.width = width;
            const {scrollWidth, clientWidth} = doc.documentElement;
            p.expect(scrollWidth <= clientWidth, `${id} no se desborda con ${width}: ${scrollWidth} > ${clientWidth}`);
            // En el celular las tablas se desplazan, y en los más chicos también alguna fórmula
            if (width === '360px') continue;
            const integers = $(id).querySelectorAll(width === '100%' ? 'math[display], .scroll' : 'math[display]');
            for (const e of integers) {
                p.expect(e.scrollWidth <= e.clientWidth, `entra con ${width}: ${e.textContent.slice(0, 40)}`);
            }
        }
    }
    await p.openTopic(frameElement, 'colors');
    $('theory-coloring-clear').click();
    doc.querySelector('input[value="trefoil"]').click();
    $('theory-coloring-solve').click();
    $('colors').scrollIntoView();
    return output;
};
