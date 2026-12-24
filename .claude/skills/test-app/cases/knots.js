/** Cada nudo del catálogo recién cargado y a medio relajar, con sus paredes. */
export default async (p) => {
    const output = {};
    for (const id of [...p.app.panel._cards.keys()]) {
        p.load(id);
        const initial = p.snapshot();
        p.frames(40);
        const relaxed = p.snapshot();
        p.expect(relaxed.walls.length === 3, `${id} tiene tres paredes`);
        p.expect(p.app.session.measure().intact, `${id} sigue siendo el mismo nudo`);
        output[id] = {initial, relaxed};
    }
    return output;
};
