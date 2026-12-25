/** Color a lo largo de la cuerda, con las paredes. */
export default async (p) => {
    p.choose('rope-coloring', 'along');
    p.load('trefoil');
    p.frames(80);
    return p.snapshot();
};
