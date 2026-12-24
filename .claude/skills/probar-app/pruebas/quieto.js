/** Con el nudo quieto no se dibuja de nuevo; al cambiar cualquier cosa que se vea, sí. */
export default async (p) => {
    const {app} = p, {renderer} = app, dibujar = renderer.render.bind(renderer);
    let dibujos = 0;
    renderer.render = (...datos) => {
        dibujos++;
        dibujar(...datos);
    };
    const contar = (n = 1) => {
        dibujos = 0;
        p.cuadros(n);
        return dibujos;
    };
    /** La cámara y la superficie llegan de a poco a su lugar. */
    const aquietar = () => {
        for (let k = 0; k < 100; k++) if (contar(10) === 0) return true;
        return false;
    };
    p.cargar('borromean');
    p.exigir(contar(20) === 20, 'mientras se acomoda se dibuja siempre');
    app.session.relaxing = false;
    p.exigir(aquietar(), 'en pausa no se dibuja');
    const cambia = (texto, hacer) => {
        hacer();
        p.exigir(contar() === 1, `se dibuja: ${texto}`);
        p.exigir(aquietar(), `y después no: ${texto}`);
    };
    for (const id of ['signs', 'color-arcs', 'orientation', 'color-curvature', 'beads', 'ribbon', 'walls', 'seifert']) {
        for (const prendida of [!p.$(id).checked, p.$(id).checked]) cambia(id, () => p.cambiar(id, prendida));
    }
    cambia('el grosor', () => p.cambiar('radius', 0.5));
    cambia('la vista', () => app.camera.rotate(0.1, 0));
    cambia('el tema', () => document.querySelector('input[name="theme"][value="dark"]').click());
    cambia('el tamaño', () => {
        renderer.canvas.style.width = '500px';
    });
    cambia('girar el nudo', () => app.session.rotate([0, 1, 0], 0.1));
    p.cambiar('auto-rotate', true);
    p.exigir(contar(5) === 5, 'girando se dibuja siempre');
    p.cambiar('auto-rotate', false);
    // Si se pierde la placa de video, hay que dibujar todo otra vez
    const perder = renderer.canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    const llega = (evento) => new Promise((listo) => {
        renderer.canvas.addEventListener(evento, listo, {once: true});
    });
    const perdida = llega('webglcontextlost');
    perder.loseContext();
    await perdida;
    p.cuadros(5);
    // Recién se puede pedir de vuelta cuando terminó el aviso
    await new Promise((listo) => setTimeout(listo));
    const vuelta = llega('webglcontextrestored');
    perder.restoreContext();
    await vuelta;
    p.exigir(contar() === 1, 'se dibuja: volvió la placa de video');
    return {};
};
