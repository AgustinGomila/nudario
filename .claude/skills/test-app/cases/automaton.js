/** Autómatas de nudos en la teoría: un paso, correr hasta el equilibrio, un ciclo, tocar un arco, y el celular. */
export default async (p) => {
    const frameElement = await p.openPage('theory.html');
    await p.openTopic(frameElement, 'automata');
    const doc = frameElement.contentDocument, $ = (id) => doc.getElementById(id);
    const text = () => $('theory-automaton-result').textContent;
    const numbers = () => [...doc.querySelectorAll('#theory-automaton .arc text')].map((e) => e.textContent).join(' ');
    const choose = (group, value) => doc.querySelector(`input[name="automaton-${group}"][value="${value}"]`).click();
    const running = () => $('theory-automaton-run').textContent === 'Pausar';
    const output = {start: `${numbers()} · ${text()}`};
    p.expect(numbers() === '0 0 0 0 1', numbers());

    choose('order', 'fixed');
    $('theory-automaton-step').click();
    output.step = `${numbers()} · ${text()}`;
    p.expect(text().startsWith('Paso 1: se corrigió '), text());

    choose('modulus', 'compared');
    $('theory-automaton-run').click();
    p.expect(running(), 'corre');
    await p.until(() => !running(), 'completa el ciclo');
    p.expect(text().includes('cada 6 pasos'), text());
    output.cycle = `${numbers()} · ${text()}`;

    choose('order', 'random');
    $('theory-automaton-run').click();
    $('theory-automaton-run').click();
    p.expect(!running(), 'se pausa');

    // La regla de Alexander: un solo N, |Δ(t)|, y con más de un número en equilibrio
    choose('knot', 'trefoil');
    choose('rule', 'alexander');
    const rule = doc.querySelector('input[name="automaton-rule"][value="alexander"]').parentElement;
    p.expect(rule.textContent === 't = −2', rule.textContent);
    choose('order', 'fixed');
    $('theory-automaton-run').click();
    await p.until(() => !running(), 'se equilibra');
    p.expect(text().includes('con más de un número'), text());
    output.alexander = `${numbers()} · ${text()}`;
    choose('rule', 'coloring');

    // Con determinante 1 solo queda N = 3
    choose('knot', 'tangledCircle');
    const labels = [...doc.querySelectorAll('input[name="automaton-modulus"]')].map((e) => e.parentElement);
    p.expect(labels.map((e) => e.checkVisibility()).join() === 'false,true', 'un solo N a la vista');
    choose('knot', 'sixThree');
    p.expect(labels[0].textContent === 'N = 13' && labels[0].checkVisibility(), labels[0].textContent);

    const arcs = [...doc.querySelectorAll('#theory-automaton .arc')];
    arcs.forEach((arc, k) => {
        for (let n = 0; n < 2 * k; n++) arc.dispatchEvent(new MouseEvent('click', {bubbles: true}));
    });
    output.touched = `${numbers()} · ${text()}`;
    p.expect(numbers() === '0 2 4 6 8 11', numbers());
    p.expect(new Set(arcs.map((arc) => frameElement.contentWindow.getComputedStyle(arc).color)).size === arcs.length,
        'cada número con su color');

    for (const width of ['360px', '100%']) {
        frameElement.style.width = width;
        const {scrollWidth, clientWidth} = doc.documentElement;
        p.expect(scrollWidth <= clientWidth, `no se desborda con ${width}: ${scrollWidth} > ${clientWidth}`);
    }
    $('theory-automaton').closest('.workbench').scrollIntoView();
    return output;
};
