/** Quiralidad en la teoría: cada trébol da la vuelta, frena a la mitad y vuelve, en pantalla ancha y de celular. */
export default async (p) => {
    const MAX_CUADROS = 1000;   // la vuelta entera lleva unos 460
    const marco = await p.abrirPagina('teoria.html');
    const doc = marco.contentDocument, $ = (id) => doc.getElementById(id);
    const texto = () => $('theory-chirality-result').textContent;
    let avanzar;
    const hasta = (inicio) => {
        for (let k = 0; k < MAX_CUADROS && !texto().startsWith(inicio); k++) avanzar();
        p.exigir(texto().startsWith(inicio), `llega a «${inicio}»: ${texto()}`);
    };
    const lienzos = [...doc.querySelectorAll('.mirror canvas')], botones = [...doc.querySelectorAll('.mirror button')];
    /** Por lienzo, la opacidad de cada píxel, 0..255. */
    const pintados = () => lienzos.map((lienzo) => {
        const {data} = lienzo.getContext('2d').getImageData(0, 0, lienzo.width, lienzo.height);
        return Array.from({length: data.length / 4}, (_, i) => data[4 * i + 3]);
    });
    // Pasan de vacío a lleno, o al revés: el suavizado de los bordes cambia según dibuje la GPU o el procesador
    const distintos = (a, b) => a.filter((opacidad, i) => Math.abs(opacidad - b[i]) > 200).length;
    $('quiralidad').scrollIntoView();
    const quietos = pintados(), nombres = [...doc.querySelectorAll('.mirror figcaption')].map((e) => e.textContent);
    p.exigir(lienzos.length === 2 && distintos(...quietos) > 1000, 'hay dos, y son distintos');

    const alto = doc.documentElement.scrollHeight;
    // Lo único que pide cuadros al abrir es el par de Perko. Después, el primero lo pide el botón
    await p.hasta(() => !$('theory-perko-position').disabled, 'termina de calcular el par de Perko', 40_000);
    const detenida = p.detener(marco.contentWindow);
    botones[0].click();
    avanzar = await detenida;
    hasta('Girando');
    p.exigir(botones[1].disabled && !botones[0].disabled, 'gira uno por vez');
    hasta('Media vuelta');
    // La silueta, sin los cruces: los puntos pintados lejos de donde se cortan las hebras coinciden
    const mitad = pintados(), total = mitad[0].filter(Boolean).length, cruces = distintos(...mitad);
    p.exigir(cruces > 0 && cruces < total / 5, `la misma silueta salvo los cruces: ${cruces} de ${total}`);
    hasta('Girando');
    hasta('Volvió');
    const restos = pintados().map((dibujo, k) => distintos(dibujo, quietos[k]));
    p.exigir(Math.max(...restos) === 0 && botones.every((b) => !b.disabled), `vuelve a su lugar: ${restos}`);
    p.exigir(doc.documentElement.scrollHeight === alto, 'la página no salta');

    for (const ancho of ['360px', '100%']) {
        marco.style.width = ancho;
        const {scrollWidth, clientWidth} = doc.documentElement;
        p.exigir(scrollWidth <= clientWidth, `no se desborda con ${ancho}`);
    }
    $('quiralidad').scrollIntoView();
    botones[1].click();
    hasta('Media vuelta');
    return {nombres};
};
