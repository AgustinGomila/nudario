/** El trébol de Quiralidad en toda la vuelta: nada pintado sale de la cuerda, tampoco donde se la ve de canto. */
/** Píxeles del lienzo, grosor de la cuerda y margen de drawThumbnail respecto de él, y posiciones en una vuelta. */
const SIDE = 240, THICKNESS = 0.05, MARGIN = 0.1, STEPS = 180;

export default async (p) => {
    const loadModule = (path) => import(new URL(path, location.href).href);
    const {drawThumbnail} = await loadModule('src/render/thumbnail.js');
    const {mirrorPair, turned} = await loadModule('src/ui/chirality-bench.js');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIDE;
    const ctx = canvas.getContext('2d', {willReadFrequently: true});
    let worst = {far: 0};
    for (const [which, knot] of mirrorPair().entries()) {
        const extent = knot.radius(), scale = SIDE * (0.5 - MARGIN) / extent;
        for (let step = 0; step < STEPS; step++) {
            const spun = turned(knot, 2 * Math.PI * step / STEPS), {positions, next, vertexCount} = spun;
            drawThumbnail(canvas, spun, ['#000'], {line: THICKNESS, extent});
            const {data} = ctx.getImageData(0, 0, SIDE, SIDE);
            const point = (i) => [SIDE / 2 + scale * positions[3 * i], SIDE / 2 - scale * positions[3 * i + 1]];
            const sides = Array.from({length: vertexCount}, (_, i) => [point(i), point(next[i])]);
            for (let k = 0; k < SIDE * SIDE; k++) {
                if (data[4 * k + 3] < 128) continue;
                const x = k % SIDE + 0.5, y = Math.floor(k / SIDE) + 0.5;
                let near = Infinity;
                for (const [[ax, ay], [bx, by]] of sides) {
                    const dx = bx - ax, dy = by - ay, length = dx * dx + dy * dy || 1;
                    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length));
                    near = Math.min(near, Math.hypot(x - ax - t * dx, y - ay - t * dy));
                }
                const far = near - SIDE * THICKNESS / 2;
                if (far > worst.far) worst = {far, which, degrees: 360 * step / STEPS};
            }
        }
    }
    p.expect(worst.far < 1.5, `sobresale ${worst.far.toFixed(1)} píxeles de ${SIDE}, a ${worst.degrees}°`);
    return {steps: STEPS};
};
