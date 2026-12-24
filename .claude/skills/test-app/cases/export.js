/** Exportar a STL y OBJ: los archivos que bajan, con las medidas que dice la ventana. */
export default async (p) => {
    const lowered = [], create = URL.createObjectURL;
    URL.createObjectURL = (blob) => {
        lowered.push({blob});
        return create.call(URL, blob);
    };
    // Sin bajar nada de verdad: alcanza con el enlace que se tocaría
    HTMLAnchorElement.prototype.click = function () {
        lowered.at(-1).name = this.download;
    };
    const text = () => p.$('export-info').textContent;
    p.load('hopf');
    p.frames(200);
    p.$('topic-look-tab').click();
    p.$('export-open').click();
    p.expect(p.$('export').open && text().includes('80 mm'), text());
    p.expect(p.$('export').scrollHeight <= p.$('export').clientHeight, 'entra en la ventana');
    p.change('export-size', 120);
    p.expect(text().includes('120 mm'), 'el tamaño se elige');

    p.$('export-stl').click();
    p.$('export-obj').click();
    const [stl, obj] = lowered;
    p.expect(stl.name === 'enlace-de-hopf.stl' && obj.name === 'enlace-de-hopf.obj',
        `${stl.name}, ${obj.name}`);
    const view = new DataView(await stl.blob.arrayBuffer()), n = view.getUint32(80, true);
    p.expect(n > 1000 && view.byteLength === 84 + 50 * n, 'STL completo');
    let height = 0, width = [Infinity, -Infinity];
    for (let t = 0; t < n; t++) {
        for (let v = 0; v < 3; v++) {
            const x = view.getFloat32(84 + 50 * t + 12 * (v + 1), true);
            width = [Math.min(width[0], x), Math.max(width[1], x)];
            height = Math.max(height, view.getFloat32(84 + 50 * t + 12 * (v + 1) + 8, true));
        }
    }
    p.expect(height <= 120.01 && width[1] - width[0] <= 120.01, 'no pasa del tamaño');
    const lines = (await obj.blob.text()).split('\n');
    p.expect(lines.filter((l) => l.startsWith('o ')).join() === 'o enlace-de-hopf-1,o enlace-de-hopf-2',
        'una pieza por cuerda');

    // En 4D se exporta lo que se ve
    p.$('export-close').click();
    p.change('four', true);
    p.frames(30);
    p.$('export-open').click();
    p.$('export-stl').click();
    p.expect(lowered.length === 3 && lowered[2].blob.size > stl.blob.size, 'también en 4D');
};
