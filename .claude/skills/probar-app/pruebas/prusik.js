const CUADRO_MS = 16, MAX_CUADROS = 4000;

/**
 * Detiene el bucle de la página: con el reloj de verdad, los pasos por cuadro dependen de lo ocupada que esté la
 * máquina, y el texto se leería en otro momento.
 * @param {Window} ventana
 * @returns {Promise<function(): void>} avanza un cuadro
 */
async function detener(ventana) {
    let reloj = 1e6, pedido = null;   // más que el reloj de verdad: el primer cuadro no va hacia atrás
    ventana.requestAnimationFrame = (cuadro) => {
        pedido = cuadro;
    };
    ventana.performance.now = () => reloj;
    // El último que pidió con el reloj de verdad
    while (!pedido) await new Promise((r) => setTimeout(r, 10));
    return () => pedido(reloj += CUADRO_MS);
}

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
    const avanzar = await detener(marco.contentWindow);
    const hasta = (esperado) => {
        for (let k = 0; k < MAX_CUADROS && $('outcome').dataset.outcome !== esperado; k++) avanzar();
        if ($('outcome').dataset.outcome !== esperado) throw new Error(`se esperaba ${esperado}`);
        return [$('outcome').textContent, $('detail').textContent];
    };
    $('friction').value = 0;
    $('load').value = 40;
    doc.querySelector('input[name="practical-knot"][value="prusik"]').click();
    salida.abajo = hasta('stopped');
    $('tail').click();
    salida.empujado = hasta('slides');
    $('tail').click();
    hasta('stopped');
    return salida;
};
