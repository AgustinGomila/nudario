/** Coloreo con tres colores: uno que se puede, uno que no, y sin paredes. */
export default async (p) => {
    p.change('color-arcs', true);
    const output = {};
    for (const [id, possible] of [['figureEight', false], ['stevedore', true], ['trefoil', true]]) {
        p.load(id);
        p.frames(80);
        output[id] = p.snapshot();
        for (const {coloring} of p.app.room.walls) {
            p.expect((new Set(coloring).size > 1) === possible,
                `${id}: coloreo ${possible ? 'con más de un color' : 'imposible'}`);
        }
    }
    p.change('walls', false);
    output.noWalls = p.snapshot();
    p.expect(p.$('color-arcs').disabled, 'sin paredes no se puede colorear');
    p.change('walls', true);
    p.snapshot();   // la captura queda con el trébol coloreado
    return output;
};
