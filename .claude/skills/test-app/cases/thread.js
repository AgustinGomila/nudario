/** Con el reloj y el otro hilo de verdad: el nudo pasa para allá, vuelve al tocarlo, y no salta. */
export default async (p) => {
    const {app} = p, {session, remote} = app;
    if (!remote) return {};
    remote.isEnabled = true;
    const {now} = Performance.prototype;
    let last = session.steps, most = 0, frames = 0;
    /** Deja pasar cuadros de verdad hasta que se cumpla, o falla. */
    const run = async (condition, text, ms = 8000) => {
        const end = now.call(performance) + ms;
        while (!condition()) {
            p.expect(now.call(performance) < end, text);
            const time = await new Promise((resolve) => requestAnimationFrame(resolve));
            p._frame(time);
            most = Math.max(most, session.steps - last);
            last = session.steps;
            frames++;
        }
    };
    const start = async (id) => {
        p.load(id);
        last = session.steps;
        await run(() => remote.isAdopted, `${id} pasa al otro hilo`);
    };
    app._lastFrame = await new Promise((resolve) => requestAnimationFrame(resolve));
    app.view.waving = true;
    await start('figureEight');
    const {steps} = session;
    await run(() => session.steps > steps + 200, 'sigue avanzando');
    p.expect(most <= 40, `sin saltos: ${most} pasos en un cuadro`);

    // Al tirar vuelve a la página, y al soltar se va de nuevo
    const at = [...session.knot.positions.slice(0, 3)];
    session.grab(0, at.map((v) => v + 2));
    await run(() => !remote.isAdopted, 'la mano la trae');
    p.expect(session.grabbedVertex === 0, 'sigue en la mano');
    session.release();
    await run(() => remote.isAdopted, 'vuelve al soltar');
    // En pausa se queda donde se veía
    session.relaxing = false;
    await run(() => !remote.isAdopted, 'la pausa la trae');
    const paused = session.steps, until = frames + 20;
    await run(() => frames >= until, 'pasan cuadros');
    p.expect(session.steps === paused, 'en pausa no avanza');
    session.relaxing = true;
    app.view.waving = false;
    // Se acomoda allá, y acá se entera
    await start('trefoil');
    await run(() => session.phase === 'settled', 'se acomoda', 25_000);
    p.expect(!remote.isAdopted || !session.active, 'ya no trabaja');
    await start('torus-7-10');
    remote.isEnabled = false;
    remote.stop();
    return {};
};
