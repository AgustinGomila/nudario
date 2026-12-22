/** Color a lo largo de la cuerda, con las paredes. */
export default async (p) => {
    p.cambiar('color-along', true);
    p.cargar('trefoil');
    p.cuadros(80);
    return p.foto();
};
