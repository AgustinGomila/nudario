/** La velocidad no depende del monitor: en dos segundos pasa lo mismo a 30, 60 y 144 Hz. */
export default async (p) => {
    const {session, camera} = p.app, output = {};
    /** Lo que cambia en ese tiempo, con cuadros de tantos por segundo. */
    const watch = (rate) => {
        p.load('figureEight');
        p.change('speed', 6);
        p.frames(1);
        const before = session.steps;
        p.frames(2 * rate, 1000 / rate);
        return {steps: session.steps - before, phase: session.phase, distance: camera.distance.toFixed(2)};
    };
    for (const rate of [30, 60, 144]) output[rate] = watch(rate);
    p.expect(Object.values(output).every(({steps}) => Math.abs(steps - 720) <= 1), JSON.stringify(output));
    p.expect(new Set(Object.values(output).map(({distance}) => distance)).size === 1, 'la vista queda igual');
    // Una pausa larga, como con la pestaña oculta, no se recupera de golpe
    const before = session.steps;
    p.frames(1, 5000);
    p.expect(session.steps - before <= 18, `un salto de ${session.steps - before} pasos`);
    return output;
};
