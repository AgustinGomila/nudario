/** Signos de los cruces en un nudo y en enlaces, solos y con el coloreo. */
export default async (p) => {
    p.change('signs', true);
    const output = {};
    for (const [id, double] of [['figureEight', null], ['whitehead', 0], ['trefoil', null], ['hopf', 2]]) {
        p.load(id);
        p.change('color-arcs', id === 'trefoil');
        p.frames(80);
        output[id] = p.snapshot();
        for (const {signs} of p.app.room.walls) {
            p.expect(double === null || Math.abs(signs.sum) === double, `${id}: la suma entre cuerdas es ${double}`);
        }
    }
    return output;
};
