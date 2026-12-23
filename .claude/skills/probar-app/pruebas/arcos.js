/** Presentación de arcos: en los datos del nudo, al desatarlo y al cambiar de nudo, y en la teoría. */
export default async (p) => {
    const cantidad = () => p.$('measure-arcs').textContent, dibujo = p.$('arcs-drawing'), salida = {};
    p.$('topic-data-tab').click();
    for (const id of ['tangledCircle', 'trefoil', 'figureEight', 'borromean']) {
        p.cargar(id);
        p.foto();
        const n = Number.parseInt(cantidad(), 10), {width, height} = dibujo.getBoundingClientRect();
        p.exigir(dibujo.querySelectorAll('path').length === 2 * n && width > 100 && height > 100, `${id} dibujado`);
        const colores = new Set([...dibujo.querySelectorAll('path')].map((e) => getComputedStyle(e).stroke));
        salida[id] = [cantidad(), p.$('arcs-pairs').textContent, colores.size];
    }
    p.cargar('trefoil');
    p.$('untangle').click();
    p.foto();
    p.exigir(p.$('arcs').hidden && cantidad() === '—', 'desatándose no hay');
    p.$('untangle').click();
    p.foto();
    p.exigir(!p.$('arcs').hidden && cantidad() === '5 arcos', 'vuelve');

    const marco = document.createElement('iframe');
    marco.style.cssText = 'position: fixed; inset: 0 auto 0 0; z-index: 9; width: 70%; height: 100%; border: 0';
    document.body.append(marco);
    await new Promise((listo) => {
        marco.onload = listo;
        marco.src = 'teoria.html';
    });
    const doc = marco.contentDocument;
    salida.teoria = [...doc.querySelectorAll('#theory-arcs figcaption')].map((e) => e.textContent);
    p.exigir(salida.teoria.length === 3, 'tres figuras');
    marco.style.width = '390px';
    p.exigir(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth, 'no se desborda en el celular');
    marco.style.width = '70%';
    p.$('arcs').scrollIntoView();
    doc.getElementById('arcos').scrollIntoView();
    return salida;
};
