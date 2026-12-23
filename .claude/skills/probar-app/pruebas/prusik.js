/** El Prusik con cuerda resbalosa y mucha carga: lo frena la traba de abajo, y la mano lo vuelve a subir. */
export default async () => {
    const marco = document.createElement('iframe');
    marco.style.cssText = 'position: fixed; inset: 0; z-index: 9; width: 100%; height: 100%; border: 0';
    document.body.append(marco);
    await new Promise((listo) => {
        marco.onload = listo;
        marco.src = 'nudos-practicos.html';
    });
    const doc = marco.contentDocument, $ = (id) => doc.getElementById(`practical-${id}`), salida = {};
    const hasta = async (esperado) => {
        for (let k = 0; k < 600 && $('outcome').dataset.outcome !== esperado; k++) {
            await new Promise((r) => setTimeout(r, 50));
        }
        if ($('outcome').dataset.outcome !== esperado) throw new Error(`se esperaba ${esperado}`);
        return [$('outcome').textContent, $('detail').textContent];
    };
    $('friction').value = 0;
    $('load').value = 40;
    doc.querySelector('input[name="practical-knot"][value="prusik"]').click();
    salida.abajo = await hasta('stopped');
    $('tail').click();
    salida.empujado = await hasta('slides');
    $('tail').click();
    await hasta('stopped');
    return salida;
};
