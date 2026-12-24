/** Atar un nudo práctico paso a paso: los pasos, volver, cambiar de nudo, saltear, y cargarlo al terminar. */
export default async (p) => {
    const MAX_FRAMES = 4000, STEP_FRAMES = 440;
    const output = {};
    let advance, frameElement;
    for (const page of ['en/practical-knots.html', 'practical-knots.html']) {
        frameElement = await p.openPage(page, frameElement);
        advance = await p.freeze(frameElement.contentWindow);
        const doc = frameElement.contentDocument, $ = (id) => doc.getElementById(`practical-${id}`);
        const choose = (knot) => doc.querySelector(`input[name="practical-knot"][value="${knot}"]`).click();
        const tying = () => $('trial').hidden && !$('tying').hidden;
        const trying = () => !$('trial').hidden && $('tying').hidden;
        const onOneLine = () => {
            for (const button of doc.querySelectorAll('.trial-panel .actions button')) {
                if (button.offsetParent) p.expect(button.offsetHeight < 50, `en un renglón: ${button.textContent}`);
            }
            p.expect(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth, 'no se desborda');
        };
        p.expect(trying(), 'empieza en la prueba');
        for (const width of ['360px', '100%']) {
            frameElement.style.width = width;
            onOneLine();
            $('tie').click();
            p.expect(tying() && doc.activeElement === $('step-next') && $('step-previous').disabled, 'se empieza');
            onOneLine();
            $('step-skip').click();
            p.expect(trying(), 'se saltea');
        }
        choose('bowline');
        $('tie').click();
        const texts = [];
        for (let step = 0; step < 6; step++) {
            texts.push(`${$('step').textContent}: ${$('step-text').textContent}`);
            if (step < 5) $('step-next').click();
        }
        texts.push($('step-next').textContent);
        $('step-previous').click();
        p.expect($('step').textContent === texts[4].split(':')[0], 'se puede volver');
        choose('eight');
        p.expect(tying() && $('step-previous').disabled, 'al cambiar de nudo se ata el otro, desde el comienzo');
        for (let step = 0; step < 5; step++) $('step-next').click();
        p.expect(trying(), 'al final se lo carga');
        for (let k = 0; k < MAX_FRAMES && $('outcome').dataset.outcome !== 'held'; k++) advance();
        p.expect($('outcome').dataset.outcome === 'held', 'cargado, se queda quieto');
        output[page] = [...texts, $('name').textContent, $('outcome').textContent];
    }
    // Para la captura: el as de guía, por la mitad
    const doc = frameElement.contentDocument;
    doc.querySelector('input[value="bowline"]').click();
    doc.getElementById('practical-tie').click();
    for (let step = 0; step < 3; step++) doc.getElementById('practical-step-next').click();
    advance(STEP_FRAMES);
    return output;
};
