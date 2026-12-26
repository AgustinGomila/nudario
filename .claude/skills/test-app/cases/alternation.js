/** Alternancia en la teoría: los dos nudos dibujados, con lo que dice de cada uno, y la sección a la vista. */
export default async (p) => {
    const frameElement = await p.openPage('theory.html');
    await p.openTopic(frameElement, 'alternation');
    const doc = frameElement.contentDocument, figure = doc.getElementById('theory-alternation');
    const texts = [...figure.querySelectorAll('figcaption')].map((e) => e.textContent);
    p.expect(texts.length === 2 && texts[0].includes('siempre alterna'), 'el primero alterna, el segundo no');
    for (const canvas of figure.querySelectorAll('canvas')) {
        const {data} = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
        p.expect(data.some((v) => v), 'están dibujados');
    }
    frameElement.style.width = '390px';
    p.expect(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth, 'no se desborda en el celular');
    frameElement.style.width = '100%';
    doc.getElementById('alternation').scrollIntoView();
    return texts;
};
