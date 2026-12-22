/** Cada nudo del catálogo recién cargado y a medio relajar, con sus paredes. */
export default async (p) => {
    const salida = {};
    for (const id of [...p.app.panel._cards.keys()]) {
        p.cargar(id);
        const inicial = p.foto();
        p.cuadros(40);
        const relajado = p.foto();
        p.exigir(relajado.paredes.length === 3, `${id} tiene tres paredes`);
        p.exigir(p.app.session.measure().intact, `${id} sigue siendo el mismo nudo`);
        salida[id] = {inicial, relajado};
    }
    return salida;
};
