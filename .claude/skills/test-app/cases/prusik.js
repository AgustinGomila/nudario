/** El Prusik con cuerda resbalosa y mucha carga: lo frena la traba de abajo, y la mano lo vuelve a subir. */
export default async (p) => {
    const MAX_FRAMES = 4000;
    const frameElement = await p.openPage('practical-knots.html');
    const doc = frameElement.contentDocument, $ = (id) => doc.getElementById(`practical-${id}`), output = {};
    const advance = await p.freeze(frameElement.contentWindow);
    const until = (expected) => {
        for (let k = 0; k < MAX_FRAMES && $('outcome').dataset.outcome !== expected; k++) advance();
        if ($('outcome').dataset.outcome !== expected) throw new Error(`se esperaba ${expected}`);
        return [$('outcome').textContent, $('detail').textContent];
    };
    $('friction').value = 0;
    $('load').value = 40;
    doc.querySelector('input[name="practical-knot"][value="prusik"]').click();
    output.below = until('stopped');
    $('tail').click();
    output.pushed = until('slides');
    $('tail').click();
    until('stopped');
    return output;
};
