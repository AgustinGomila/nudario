/** Exportar a STL y OBJ: los archivos que bajan, con las medidas que dice la ventana. */
export default async (p) => {
    const bajados = [], crear = URL.createObjectURL;
    URL.createObjectURL = (blob) => {
        bajados.push({blob});
        return crear.call(URL, blob);
    };
    // Sin bajar nada de verdad: alcanza con el enlace que se tocaría
    HTMLAnchorElement.prototype.click = function () {
        bajados.at(-1).nombre = this.download;
    };
    const texto = () => p.$('export-info').textContent;
    p.cargar('hopf');
    p.cuadros(200);
    p.$('topic-shape-tab').click();
    p.$('export-open').click();
    p.exigir(p.$('export').open && texto().includes('80 mm'), texto());
    p.exigir(p.$('export').scrollHeight <= p.$('export').clientHeight, 'entra en la ventana');
    p.cambiar('export-size', 120);
    p.exigir(texto().includes('120 mm'), 'el tamaño se elige');

    p.$('export-stl').click();
    p.$('export-obj').click();
    const [stl, obj] = bajados;
    p.exigir(stl.nombre === 'enlace-de-hopf.stl' && obj.nombre === 'enlace-de-hopf.obj',
        `${stl.nombre}, ${obj.nombre}`);
    const vista = new DataView(await stl.blob.arrayBuffer()), n = vista.getUint32(80, true);
    p.exigir(n > 1000 && vista.byteLength === 84 + 50 * n, 'STL completo');
    let alto = 0, ancho = [Infinity, -Infinity];
    for (let t = 0; t < n; t++) {
        for (let v = 0; v < 3; v++) {
            const x = vista.getFloat32(84 + 50 * t + 12 * (v + 1), true);
            ancho = [Math.min(ancho[0], x), Math.max(ancho[1], x)];
            alto = Math.max(alto, vista.getFloat32(84 + 50 * t + 12 * (v + 1) + 8, true));
        }
    }
    p.exigir(alto <= 120.01 && ancho[1] - ancho[0] <= 120.01, 'no pasa del tamaño');
    const lineas = (await obj.blob.text()).split('\n');
    p.exigir(lineas.filter((l) => l.startsWith('o ')).join() === 'o enlace-de-hopf-1,o enlace-de-hopf-2',
        'una pieza por cuerda');

    // En 4D se exporta lo que se ve
    p.$('export-close').click();
    p.cambiar('four', true);
    p.cuadros(30);
    p.$('export-open').click();
    p.$('export-stl').click();
    p.exigir(bajados.length === 3 && bajados[2].blob.size > stl.blob.size, 'también en 4D');
};
