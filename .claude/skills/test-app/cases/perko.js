/** El par de Perko en la teoría: el recorrido se calcula, anda solo, se maneja a mano y termina en el otro dibujo. */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export default async (p) => {
    const frameElement = await p.openPage('theory.html');
    await p.openTopic(frameElement, 'perko');
    const doc = frameElement.contentDocument, $ = (id) => doc.getElementById(`theory-perko${id}`);
    const control = $('-position'), button = $('-play'), text = () => $('-result').textContent;
    await p.until(() => !control.disabled, 'el recorrido se calcula');
    const go = (where) => {
        control.value = where;
        control.dispatchEvent(new Event('input'));
        return text();
    };
    const output = {opening: text()};
    button.click();
    await wait(400);
    button.click();
    const stopped = control.value;
    await wait(100);
    p.expect(Number(stopped) > 0 && control.value === stopped, 'anda y se detiene');
    output.final = go(control.max);
    const [one, other] = [...doc.querySelectorAll('#theory-perko canvas')].map((canvas) => (
        canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data));
    const different = one.filter((v, i) => i % 4 === 3 && Math.abs(v - other[i]) > 200).length;
    p.expect(different < 1500, `termina como el de al lado: ${different} píxeles`);
    frameElement.style.width = '390px';
    p.expect(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth, 'no se desborda en el celular');
    frameElement.style.width = '100%';
    output.middle = go(Math.round(control.max * 0.4));
    doc.getElementById('perko').scrollIntoView();
    return output;
};
