/** Quiralidad en la teoría: cada trébol da la vuelta, frena a la mitad y vuelve, en pantalla ancha y de celular. */
export default async (p) => {
    const MAX_FRAMES = 1000;   // la vuelta entera lleva unos 460
    const frameElement = await p.openPage('theory.html');
    await p.openTopic(frameElement, 'chirality');
    const doc = frameElement.contentDocument, $ = (id) => doc.getElementById(id);
    const text = () => $('theory-chirality-result').textContent;
    let advance;
    const until = (start) => {
        for (let k = 0; k < MAX_FRAMES && !text().startsWith(start); k++) advance();
        p.expect(text().startsWith(start), `llega a «${start}»: ${text()}`);
    };
    const canvases = [...doc.querySelectorAll('.mirror canvas')], buttons = [...doc.querySelectorAll('.mirror button')];
    /** Por lienzo, la opacidad de cada píxel, 0..255. */
    const painted = () => canvases.map((canvas) => {
        const {data} = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
        return Array.from({length: data.length / 4}, (_, i) => data[4 * i + 3]);
    });
    // Pasan de vacío a lleno, o al revés: el suavizado de los bordes cambia según dibuje la GPU o el procesador
    const different = (a, b) => a.filter((opacity, i) => Math.abs(opacity - b[i]) > 200).length;
    $('chirality').scrollIntoView();
    const still = painted(), names = [...doc.querySelectorAll('.mirror figcaption')].map((e) => e.textContent);
    p.expect(canvases.length === 2 && different(...still) > 1000, 'hay dos, y son distintos');

    const height = doc.documentElement.scrollHeight;
    // Lo único que pide cuadros al abrir es el par de Perko. Después, el primero lo pide el botón
    await p.until(() => !$('theory-perko-position').disabled, 'termina de calcular el par de Perko', 40_000);
    const frozen = p.freeze(frameElement.contentWindow);
    buttons[0].click();
    advance = await frozen;
    until('Girando');
    p.expect(buttons[1].disabled && !buttons[0].disabled, 'gira uno por vez');
    until('Media vuelta');
    // La silueta, sin los cruces: los puntos pintados lejos de donde se cortan las hebras coinciden
    const half = painted(), total = half[0].filter(Boolean).length, crossings = different(...half);
    p.expect(crossings > 0 && crossings < total / 5, `la misma silueta salvo los cruces: ${crossings} de ${total}`);
    until('Girando');
    until('Volvió');
    const leftovers = painted().map((drawing, k) => different(drawing, still[k]));
    p.expect(Math.max(...leftovers) === 0 && buttons.every((b) => !b.disabled), `vuelve a su lugar: ${leftovers}`);
    p.expect(doc.documentElement.scrollHeight === height, 'la página no salta');

    for (const width of ['360px', '100%']) {
        frameElement.style.width = width;
        const {scrollWidth, clientWidth} = doc.documentElement;
        p.expect(scrollWidth <= clientWidth, `no se desborda con ${width}`);
    }
    $('chirality').scrollIntoView();
    buttons[1].click();
    until('Media vuelta');
    return {names};
};
