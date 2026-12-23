/** El trébol de Quiralidad en toda la vuelta: nada pintado sale de la cuerda, tampoco donde se la ve de canto. */
/** Píxeles del lienzo, grosor de la cuerda y margen de drawThumbnail respecto de él, y posiciones en una vuelta. */
const LADO = 240, GROSOR = 0.05, MARGEN = 0.1, PASOS = 180;

export default async (p) => {
    const traer = (ruta) => import(new URL(ruta, location.href).href);
    const {drawThumbnail} = await traer('src/render/thumbnail.js');
    const {mirrorPair, turned} = await traer('src/ui/chirality-bench.js');
    const lienzo = document.createElement('canvas');
    lienzo.width = lienzo.height = LADO;
    const ctx = lienzo.getContext('2d', {willReadFrequently: true});
    let peor = {lejos: 0};
    for (const [cual, nudo] of mirrorPair().entries()) {
        const extent = nudo.radius(), escala = LADO * (0.5 - MARGEN) / extent;
        for (let paso = 0; paso < PASOS; paso++) {
            const girado = turned(nudo, 2 * Math.PI * paso / PASOS), {positions, next, vertexCount} = girado;
            drawThumbnail(lienzo, girado, ['#000'], {line: GROSOR, extent});
            const {data} = ctx.getImageData(0, 0, LADO, LADO);
            const punto = (i) => [LADO / 2 + escala * positions[3 * i], LADO / 2 - escala * positions[3 * i + 1]];
            const lados = Array.from({length: vertexCount}, (_, i) => [punto(i), punto(next[i])]);
            for (let k = 0; k < LADO * LADO; k++) {
                if (data[4 * k + 3] < 128) continue;
                const x = k % LADO + 0.5, y = Math.floor(k / LADO) + 0.5;
                let cerca = Infinity;
                for (const [[ax, ay], [bx, by]] of lados) {
                    const dx = bx - ax, dy = by - ay, largo = dx * dx + dy * dy || 1;
                    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / largo));
                    cerca = Math.min(cerca, Math.hypot(x - ax - t * dx, y - ay - t * dy));
                }
                const lejos = cerca - LADO * GROSOR / 2;
                if (lejos > peor.lejos) peor = {lejos, cual, grados: 360 * paso / PASOS};
            }
        }
    }
    p.exigir(peor.lejos < 1.5, `sobresale ${peor.lejos.toFixed(1)} píxeles de ${LADO}, a ${peor.grados}°`);
    return {pasos: PASOS};
};
