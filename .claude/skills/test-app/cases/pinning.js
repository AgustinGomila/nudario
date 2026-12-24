/** Fijar puntos con el puntero y con el teclado: soltar fija, tocar libera, y apagar la opción libera todos. */
export default async (p) => {
    const {session, camera} = p.app, canvas = p.app.renderer.canvas;
    const place = (vertex) => camera.project([...session.knot.positions.subarray(3 * vertex, 3 * vertex + 3)]);
    const tap = ({x, y}) => {
        p.pointer('pointerdown', x, y);
        p.frames(2);
        p.pointer('pointerup', x, y);
    };
    const carry = ({x, y}, dx, dy) => {
        p.pointer('pointerdown', x, y);
        for (let k = 1; k <= 20; k++) {
            p.pointer('pointermove', x + dx * k / 20, y + dy * k / 20);
            p.frames(4);
        }
        p.pointer('pointerup', x + dx, y + dy);
        p.frames(2);
    };
    p.load('figureEight');
    p.frames(80);
    carry(place(0), 0.1, 0.1);
    p.expect(session.pins.size === 0, 'sin la opción no fija');

    p.$('topic-motion-tab').click();
    p.change('pinning', true);
    carry(place(0), 0.25, 0.3);
    p.expect(session.pins.size === 1, 'al soltar queda fijo');
    const [fixed] = session.pins, before = session.knot.positions.slice(3 * fixed, 3 * fixed + 3);
    carry(place((fixed + 70) % session.knot.vertexCount), -0.3, -0.3);
    p.expect(session.pins.size === 2, 'y otro');
    p.expect(before.every((v, c) => v === session.knot.positions[3 * fixed + c]), 'el primero no se movió');
    p.expect(session.measure().intact, 'es el mismo nudo');
    p.frames(60);
    const output = {fixed: p.snapshot()};

    tap(place(fixed));
    p.expect(session.pins.size === 1 && !session.pins.has(fixed), 'tocarlo lo libera');

    // Con el teclado: Enter la toma, las flechas la llevan, Enter la suelta y la fija. Escape no la fija
    const press = (key) => {
        canvas.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true}));
        p.frames(10);
    };
    canvas.focus();
    const previous = session.pins.size;
    for (const key of ['Enter', 'ArrowUp', 'ArrowUp', 'Escape']) press(key);
    p.expect(session.pins.size === previous, 'Escape la suelta');
    for (const key of ['Enter', 'ArrowUp', 'ArrowUp', 'Enter']) press(key);
    p.expect(session.pins.size === previous + 1, 'Enter la fija');

    p.change('pinning', false);
    p.frames(2);
    p.expect(session.pins.size === 0, 'al apagarla se liberan');
    p.change('pinning', true);
    tap(place(20));
    p.$('restart').click();
    p.expect(session.pins.size === 0, 'Reiniciar empieza sin ninguno');
    p.change('pinning', false);
    return output;
};
