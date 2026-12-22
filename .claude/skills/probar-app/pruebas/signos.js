/** Signos de los cruces en un nudo y en enlaces, solos y con el coloreo. */
export default async (p) => {
    p.cambiar('signs', true);
    const salida = {};
    for (const [id, doble] of [['figureEight', null], ['whitehead', 0], ['trefoil', null], ['hopf', 2]]) {
        p.cargar(id);
        p.cambiar('color-arcs', id === 'trefoil');
        p.cuadros(80);
        salida[id] = p.foto();
        for (const {signs} of p.app.room.walls) {
            p.exigir(doble === null || Math.abs(signs.sum) === doble, `${id}: la suma entre cuerdas es ${doble}`);
        }
    }
    return salida;
};
