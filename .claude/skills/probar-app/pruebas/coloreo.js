/** Coloreo con tres colores: uno que se puede, uno que no, y sin paredes. */
export default async (p) => {
    p.cambiar('color-arcs', true);
    const salida = {};
    for (const [id, posible] of [['figureEight', false], ['stevedore', true], ['trefoil', true]]) {
        p.cargar(id);
        p.cuadros(80);
        salida[id] = p.foto();
        for (const {coloring} of p.app.room.walls) {
            p.exigir((new Set(coloring).size > 1) === posible,
                `${id}: coloreo ${posible ? 'con más de un color' : 'imposible'}`);
        }
    }
    p.cambiar('walls', false);
    salida.sinParedes = p.foto();
    p.exigir(p.$('color-arcs').disabled, 'sin paredes no se puede colorear');
    p.cambiar('walls', true);
    p.foto();   // la captura queda con el trébol coloreado
    return salida;
};
