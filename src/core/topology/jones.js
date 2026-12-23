/**
 * jones.js — Polinomio de Jones, por el corchete de Kauffman.
 *
 * Cada cruce se puede abrir de dos maneras. Con n cruces hay 2ⁿ estados, y cada uno deja círculos sueltos que se cuentan.
 * Distingue más que el de Alexander: también, muchas veces, a un nudo de su imagen en el espejo.
 */

/** Más cruces que estos tardan demasiado: cada uno duplica la cuenta. */
export const MAX_CROSSINGS = 14;

/**
 * @typedef {Object} Jones
 * @property {number} lowest — menor exponente, en mitades: los enlaces de una cantidad par de cuerdas los tienen impares
 * @property {number[]} coefficients — desde `lowest`, de a un exponente entero
 */

/**
 * @param {import('../knots/knot.js').Knot} knot
 * @param {import('./crossings.js').Crossing[]} crossings — de una misma vista
 * @returns {Jones}
 */
export function jonesPolynomial(knot, crossings) {
    if (crossings.length > MAX_CROSSINGS) throw new Error(`Demasiados cruces: ${crossings.length}`);
    const {corners, edgeCount, loose} = planarDiagram(knot, crossings), n = crossings.length;
    // Por potencia de A, corrida para que no haya negativas
    const shift = 3 * n + 2 * (edgeCount + loose), bracket = new Array(2 * shift + 1).fill(0);
    for (let state = 0; state < 2 ** n; state++) {
        const parent = Array.from({length: edgeCount}, (_, i) => i);
        const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
        let power = 0;
        corners.forEach(([a, b, c, d], k) => {
            const opened = state >> k & 1;
            power += opened ? -1 : 1;
            for (const [i, j] of opened ? [[b, c], [d, a]] : [[a, b], [c, d]]) parent[root(i)] = root(j);
        });
        const circles = parent.filter((p, i) => p === i).length + loose;
        // (−A² − A⁻²) por cada círculo después del primero
        for (let k = 0, ways = 1; k < circles; k++) {
            bracket[shift + power + 2 * (circles - 1) - 4 * k] += (circles % 2 ? 1 : -1) * ways;
            ways = ways * (circles - 1 - k) / (k + 1);
        }
    }
    const writhe = crossings.reduce((sum, {sign}) => sum + sign, 0);
    // (−A³) a la −writhe, y A = t^(−1/4)
    const terms = bracket.map((c, i) => ({c: writhe % 2 ? 0 - c : c, half: -(i - shift - 3 * writhe) / 2})).filter(({c}) => c !== 0);
    const lowest = Math.min(...terms.map(({half}) => half)), highest = Math.max(...terms.map(({half}) => half));
    const coefficients = new Array((highest - lowest) / 2 + 1).fill(0);
    for (const {c, half} of terms) coefficients[(half - lowest) / 2] = c;
    return {lowest, coefficients};
}

/**
 * Los cuatro tramos de cada cruce, en sentido antihorario desde el que llega por abajo.
 * @param {import('../knots/knot.js').Knot} knot
 * @param {import('./crossings.js').Crossing[]} crossings
 * @returns {{corners: number[][], edgeCount: number, loose: number}} `loose`: cuerdas sin ningún cruce
 */
function planarDiagram(knot, crossings) {
    const sides = crossings.map(() => ({}));
    let edgeCount = 0, loose = 0;
    knot.components.forEach((_, component) => {
        const events = crossings.flatMap((c, k) => [
            ...(c.overComponent === component ? [{at: c.over, k, level: 'over'}] : []),
            ...(c.underComponent === component ? [{at: c.under, k, level: 'under'}] : []),
        ]).sort((a, b) => a.at - b.at);
        if (events.length === 0) loose++;
        events.forEach(({k, level}, i) => {
            sides[k][level] = {incoming: edgeCount + i, outgoing: edgeCount + (i + 1) % events.length};
        });
        edgeCount += events.length;
    });
    const corners = crossings.map(({sign}, k) => {
        const {over, under} = sides[k];
        return sign > 0 ? [under.incoming, over.outgoing, under.outgoing, over.incoming]
            : [under.incoming, over.incoming, under.outgoing, over.outgoing];
    });
    return {corners, edgeCount, loose};
}
