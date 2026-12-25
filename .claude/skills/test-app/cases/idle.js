/** Con el nudo quieto no se dibuja de nuevo; al cambiar cualquier cosa que se vea, sí. */
export default async (p) => {
    const {app} = p, {renderer} = app, draw = renderer.render.bind(renderer);
    let drawings = 0;
    renderer.render = (...data) => {
        drawings++;
        draw(...data);
    };
    const count = (n = 1) => {
        drawings = 0;
        p.frames(n);
        return drawings;
    };
    /** La cámara y la superficie llegan de a poco a su lugar. */
    const settle = () => {
        for (let k = 0; k < 100; k++) if (count(10) === 0) return true;
        return false;
    };
    p.load('borromean');
    p.expect(count(20) === 20, 'mientras se acomoda se dibuja siempre');
    app.session.relaxing = false;
    p.expect(settle(), 'en pausa no se dibuja');
    const changes = (text, make) => {
        make();
        p.expect(count() === 1, `se dibuja: ${text}`);
        p.expect(settle(), `y después no: ${text}`);
    };
    for (const id of ['signs', 'color-arcs', 'orientation', 'walls', 'seifert']) {
        for (const lit of [!p.$(id).checked, p.$(id).checked]) changes(id, () => p.change(id, lit));
    }
    for (const [group, values] of [
        ['rope-shape', ['beads', 'ribbon', 'tube']], ['rope-coloring', ['along', 'curvature', 'rope']],
    ]) for (const value of values) changes(value, () => p.choose(group, value));
    changes('el grosor', () => p.change('radius', 0.5));
    changes('la vista', () => app.camera.rotate(0.1, 0));
    changes('el tema', () => document.querySelector('input[name="theme"][value="dark"]').click());
    changes('el tamaño', () => {
        renderer.canvas.style.width = '500px';
    });
    changes('girar el nudo', () => app.session.rotate([0, 1, 0], 0.1));
    p.change('auto-rotate', true);
    p.expect(count(5) === 5, 'girando se dibuja siempre');
    p.change('auto-rotate', false);
    // Si se pierde la placa de video, hay que dibujar todo otra vez
    const lose = renderer.canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    const arrives = (event) => new Promise((ready) => {
        renderer.canvas.addEventListener(event, ready, {once: true});
    });
    const lost = arrives('webglcontextlost');
    lose.loseContext();
    await lost;
    p.frames(5);
    // Recién se puede pedir de vuelta cuando terminó el aviso
    await new Promise((ready) => setTimeout(ready));
    const turn = arrives('webglcontextrestored');
    lose.restoreContext();
    await turn;
    p.expect(count() === 1, 'se dibuja: volvió la placa de video');
    return {};
};
