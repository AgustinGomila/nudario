/** Alternancia en la teoría: los dos nudos dibujados, con lo que dice de cada uno, y la sección a la vista. */
export default async (p) => {
    const marco = await p.abrirPagina('teoria.html');
    const doc = marco.contentDocument, figura = doc.getElementById('theory-alternation');
    const textos = [...figura.querySelectorAll('figcaption')].map((e) => e.textContent);
    p.exigir(textos.length === 2 && textos[0].includes('siempre alterna'), 'el primero alterna, el segundo no');
    for (const lienzo of figura.querySelectorAll('canvas')) {
        const {data} = lienzo.getContext('2d').getImageData(0, 0, lienzo.width, lienzo.height);
        p.exigir(data.some((v) => v), 'están dibujados');
    }
    marco.style.width = '390px';
    p.exigir(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth, 'no se desborda en el celular');
    marco.style.width = '100%';
    doc.getElementById('alternancia').scrollIntoView();
    return textos;
};
