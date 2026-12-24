/** Color a lo largo de la cuerda, con las paredes. */
export default async (p) => {
    p.change('color-along', true);
    p.load('trefoil');
    p.frames(80);
    return p.snapshot();
};
