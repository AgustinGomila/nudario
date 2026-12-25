/**
 * jones.js — Polinomio de Jones, por el corchete de Kauffman.
 *
 * Cada cruce se puede abrir de dos maneras, y cada combinación deja círculos sueltos que se cuentan. En vez de recorrer
 * las 2ⁿ combinaciones, se agrega un cruce por vez y se juntan las que dejan las mismas puntas unidas: son pocas.
 * Distingue más que el de Alexander: también, muchas veces, a un nudo de su imagen en el espejo.
 */

/**
 * @typedef {Object} Jones
 * @property {number} lowest — menor exponente, en mitades: los enlaces de una cantidad par de cuerdas los tienen
 *   impares
 * @property {number[]} coefficients — desde `lowest`, de a un exponente entero
 */

/**
 * @param {{components: Object[]}} knot — un Knot, o solo sus cuerdas: la forma no hace falta
 * @param {import('./crossings.js').Crossing[]} crossings — de una misma vista
 * @returns {Jones}
 */
export function jonesPolynomial(knot, crossings) {
    const {corners, loose} = planarDiagram(knot, crossings), n = crossings.length;
    // Por potencia de A, corrida para que no haya negativas: 1 por cruce y 2 por círculo, que no pasan de 2n + loose
    const shift = 5 * n + 2 * loose + 2;
    let bracket = openCrossings(corners, shift);
    for (let k = 0; k < loose; k++) bracket = addCircle(bracket);
    bracket = removeCircle(bracket);
    const writhe = crossings.reduce((sum, {sign}) => sum + sign, 0);
    // (−A³) a la −writhe, y A = t^(−1/4)
    const terms = bracket.map((c, i) => ({c: writhe % 2 ? 0 - c : c, half: -(i - shift - 3 * writhe) / 2}))
        .filter(({c}) => c !== 0);
    const lowest = Math.min(...terms.map(({half}) => half)), highest = Math.max(...terms.map(({half}) => half));
    const coefficients = new Array((highest - lowest) / 2 + 1).fill(0);
    for (const {c, half} of terms) coefficients[(half - lowest) / 2] = c;
    return {lowest, coefficients};
}

/**
 * Suma sobre todas las maneras de abrir los cruces. Cada círculo multiplica por −A² − A⁻², también el primero.
 * @param {number[][]} corners — de planarDiagram()
 * @param {number} shift — lugar de A⁰ en el resultado
 * @returns {Float64Array} por potencia de A
 */
function openCrossings(corners, shift) {
    const one = new Float64Array(2 * shift + 1);
    one[shift] = 1;
    /** Qué puntas sueltas une cada camino, y la suma de los que las unen así. */
    let states = new Map([['', {ends: new Map(), sum: one}]]);
    const rest = new Set(corners), open = new Set();
    // Cada cruce lleva los exponentes, como mucho, uno más lejos, y dos más por cada círculo que cierre
    for (let reach = 0; rest.size; reach += 5) {
        // El que toca más puntas sueltas: así hay menos maneras de unirlas
        const touching = (edges) => edges.filter((edge) => open.has(edge)).length;
        const corner = [...rest].reduce((best, edges) => (touching(edges) > touching(best) ? edges : best));
        rest.delete(corner);
        for (const edge of corner) if (!open.delete(edge)) open.add(edge);
        const [a, b, c, d] = corner, following = new Map(), order = [...open];
        for (const {ends, sum} of states.values()) {
            for (const [power, pairs] of [[1, [[a, b], [c, d]]], [-1, [[b, c], [d, a]]]]) {
                const joined = new Map(ends);
                let term = sum;
                for (const [from, to] of pairs) if (join(joined, from, to)) term = addCircle(term);
                // Las puntas sueltas son las mismas en todos: alcanza con decir a cuál va cada una
                const key = order.map((edge) => joined.get(edge)).join(' ');
                let same = following.get(key);
                if (!same) following.set(key, same = {ends: joined, sum: new Float64Array(sum.length)});
                const total = same.sum;
                for (let i = shift - reach - 4; i <= shift + reach + 4; i++) total[i + power] += term[i];
            }
        }
        states = following;
    }
    return states.get('').sum;
}

/**
 * Agrega un camino entre dos tramos. Si uno ya era punta de otro camino, los une.
 * @param {Map<number, number>} ends — por punta suelta, la otra de su camino; se modifica
 * @param {number} from
 * @param {number} to
 * @returns {boolean} si se cerró un círculo
 */
function join(ends, from, to) {
    if (from === to || ends.get(from) === to) {
        ends.delete(from);
        ends.delete(to);
        return true;
    }
    const [start, end] = [from, to].map((edge) => {
        const other = ends.get(edge);
        if (other === undefined) return edge;
        ends.delete(edge);
        ends.delete(other);
        return other;
    });
    ends.set(start, end).set(end, start);
    return false;
}

/** Multiplica por −A² − A⁻². @param {Float64Array} sum — con dos lugares libres en cada punta */
function addCircle(sum) {
    const product = new Float64Array(sum.length);
    for (let i = 2; i < sum.length - 2; i++) product[i] = 0 - sum[i - 2] - sum[i + 2];
    return product;
}

/** Divide por −A² − A⁻²: el corchete no cuenta el primer círculo. @param {Float64Array} sum — múltiplo de eso */
function removeCircle(sum) {
    const quotient = new Array(sum.length).fill(0);
    for (let i = 2; i < sum.length; i++) quotient[i] = 0 - sum[i - 2] - (quotient[i - 4] ?? 0);
    return quotient;
}

/**
 * Los cuatro tramos de cada cruce, en sentido antihorario desde el que llega por abajo.
 * @param {{components: Object[]}} knot
 * @param {import('./crossings.js').Crossing[]} crossings
 * @returns {{corners: number[][], loose: number}} `loose`: cuerdas sin ningún cruce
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
    return {corners, loose};
}
