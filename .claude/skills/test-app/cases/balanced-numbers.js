/** Números en equilibrio en las paredes: siguen al nudo al relajarse y al girar, y empiezan de nuevo si cambia. */
export default async (p) => {
    p.change('balanced-numbers', true);
    const {room, session} = p.app, output = {};
    const labels = () => [...document.querySelectorAll('#wall-labels span')].map((e) => e.textContent);
    const shown = () => [...document.querySelectorAll('#number-labels .arc-number')].filter((e) => !e.hidden);
    const states = () => room.walls.map(({numbers}) => numbers?.values.join(' ') ?? null);

    for (const [id, modulus] of [['trefoil', 3], ['figureEight', 5], ['sixThree', 13], ['borromean', 16]]) {
        p.load(id);
        p.frames(80);
        output[id] = {...p.snapshot(), states: states()};
        for (const {numbers} of room.walls) {
            p.expect(numbers?.modulus === modulus && new Set(numbers.values).size > 1, `${id}: con más de un número`);
        }
        p.expect(shown().length > 0 && labels().some((text) => text.includes(`N = ${modulus}`)), `${id}: a la vista`);
    }

    // Una vuelta entera del nudo quieto los devuelve; ir a ver la pared de atrás, también
    session.relaxing = false;
    p.frames(2);
    const before = states();
    for (let k = 0; k < 60; k++) {
        session.rotate([0.36, 0.48, 0.8], Math.PI / 30);
        p.frames(1);
    }
    p.expect(states().join() === before.join(), 'una vuelta los devuelve');
    session.relaxing = true;

    p.change('speed', 30);
    p.load('sixThree');
    p.frames(60);
    output.fast = states();
    p.expect(!output.fast.includes(null), 'a toda velocidad');

    p.load('tangledCircle');
    p.frames(5);
    p.expect(states().every((s) => s === null) && shown().length === 0, 'el círculo no tiene');
    p.expect(labels().some((text) => text.includes('solo con un mismo número')), labels().join());

    p.load('trefoil');
    p.change('four', true);
    p.frames(5);
    p.expect(states().every((s) => s === null), 'en 4D no hay');
    p.change('four', false);
    p.frames(5);
    p.expect(!states().includes(null), 'al volver, sí');

    // Con un cruce cambiado, el ocho pasa a ser otro nudo: mientras cambia no hay números, y después son los del nuevo
    p.load('figureEight');
    p.frames(60);
    p.change('change-crossings', true);
    p.frames(2);
    [...document.querySelectorAll('.crossing-button')].find((e) => e.checkVisibility()).click();
    p.frames(2);
    p.expect(session.changing && states().every((s) => s === null), 'mientras cambia no hay');
    for (let k = 0; k < 40 && session.changing; k++) p.frames(10);
    p.frames(5);
    output.changed = {modulus: session.modulus, states: states()};
    p.expect(!session.changing && states().every((s) => (s !== null) === (session.modulus > 1)), 'los del nudo nuevo');
    p.change('change-crossings', false);

    p.change('walls', false);
    p.frames(2);
    p.expect(p.$('balanced-numbers').disabled && shown().length === 0, 'sin paredes no hay números');
    p.change('walls', true);
    p.load('figureEight');
    p.frames(120);
    p.snapshot();
    return output;
};
