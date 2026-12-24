/** Nudos dibujados a mano: del trazo a la cuerda, y qué nudo es. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {buildKnot, CATALOG, catalogEntry} from '../src/core/knots/catalog.js';
import {
    BOARD, closeStroke, createDrawing, drawingId, flipCrossing, readDrawing, topologyOf,
} from '../src/core/knots/drawing.js';
import {ENCYCLOPEDIA} from '../src/core/knots/encyclopedia.js';
import {drawnEntry, findEntry} from '../src/core/knots/entries.js';
import {COMPLETE_CROSSINGS, identify, table} from '../src/core/knots/identify.js';
import {findCrossings, FRONT, linkingNumbers} from '../src/core/topology/crossings.js';
import {identityText, knotText} from '../src/ui/knot-text.js';


/** Trazo de una curva de período 2π, con radio 1, en el cuadro. */
const stroke = (curve, x = 500, y = 500, size = 380) => Array.from({length: 400}, (_, k) => {
    const [u, v] = curve(2 * Math.PI * k / 400 + 0.1);
    return [x + size * u, y + size * v];
});
const circle = (t) => [Math.cos(t), Math.sin(t)];
const trefoil = (t) => [(Math.sin(t) + 2 * Math.sin(2 * t)) / 3, (Math.cos(t) - 2 * Math.cos(2 * t)) / 3];
const figureEight = (t) => [Math.cos(3 * t), Math.sin(3 * t)].map((v) => v * (2 + Math.cos(2 * t)) / 3);
/** El nudo tórico (2, 7): 7₁. */
const septafoil = (t) => [Math.cos(2 * t), Math.sin(2 * t)].map((v) => v * (1 + 0.4 * Math.cos(7 * t)) / 1.4);
const eight = (t) => [Math.sin(t), Math.sin(2 * t) / 2];
const draw = (...strokes) => createDrawing(strokes.map(closeStroke));
const identityOf = (drawing) => identify(drawing.curves.length, topologyOf(drawing));
const symbols = (drawing) => identityOf(drawing).map(({entries}) => entries.map(({symbol}) => symbol).join('#'));

test('un trébol dibujado es un trébol, y con un cruce cambiado ya no', () => {
    const drawing = draw(stroke(trefoil));
    assert.equal(drawing.crossings.length, 3);
    assert.deepEqual(symbols(drawing), ['3₁']);
    assert.ok(identityOf(drawing)[0].certain);
    for (const k of [0, 1, 2]) assert.deepEqual(symbols(flipCrossing(drawing, k)), ['0₁']);
    const mirrored = [0, 1, 2].reduce(flipCrossing, drawing);
    assert.deepEqual(symbols(mirrored), ['3₁']);
});

test('cuerdas: enganchadas, encimadas y sueltas', () => {
    const rings = draw(stroke(circle, 400, 500, 200), stroke(circle, 600, 500, 200));
    assert.deepEqual(symbols(rings), ['2²₁']);
    const [stacked] = identityOf(flipCrossing(rings, 0));
    assert.ok(stacked.unlinked && !stacked.certain && stacked.entries.length === 0);
    assert.deepEqual(symbols(draw(stroke(circle, 200, 500, 100), stroke(trefoil, 650, 500, 250))), ['0₁', '3₁']);
    assert.deepEqual(symbols(draw(stroke(eight))), ['0₁']);
});

test('un enlace con el polinomio de Jones de otro, pero distinto número de enlace, no se confunde', () => {
    // Un anillo alrededor de una hebra del ocho: los coeficientes son los de 6²₂, que está enlazado tres veces
    const ringed = draw(stroke(figureEight), stroke(circle, 880, 500, 60));
    assert.equal(ringed.crossings.length, 6);
    assert.equal(Math.abs(linkingNumbers(topologyOf(ringed), 2)[0]), 1);
    assert.deepEqual(symbols(ringed), ['']);
});

test('agregar una cuerda no cambia los cruces que ya estaban, y los nuevos alternan con ellos', () => {
    const first = draw(stroke(trefoil)), added = closeStroke(stroke(circle, 500, 500, 200));
    for (const before of [first, [0, 1, 2].reduce(flipCrossing, first), flipCrossing(first, 1)]) {
        const after = createDrawing([...before.curves, added], before);
        const kept = after.crossings.filter(({second}) => second.curve === 0);
        assert.deepEqual(kept.map(({firstOver}) => firstOver), before.crossings.map(({firstOver}) => firstOver));
        assert.ok(after.crossings.length > 3);
    }
});

test('un trazo: se cierra aunque se pase de largo, y uno muy corto no cuenta', () => {
    const over = [...stroke(circle), ...stroke(circle).slice(0, 30)];
    assert.equal(createDrawing([closeStroke(over)]).crossings.length, 0);
    assert.equal(closeStroke([[1, 1], [5, 9]]), null);
    assert.equal(closeStroke([]), null);
    assert.ok(closeStroke(stroke(circle, 900)).flat().every((v) => Number.isInteger(v) && v >= 0 && v <= BOARD));
});

test('los diagramas de la enciclopedia, dibujados de nuevo, se reconocen', () => {
    for (const entry of ENCYCLOPEDIA) {
        const knot = buildKnot(entry), [piece, ...rest] = identify(knot.components.length, findCrossings(knot, FRONT));
        const names = [piece.entries, ...piece.others].map((found) => found.map(({symbol}) => symbol).join('#'));
        assert.ok(names.includes(entry.symbol) && rest.length === 0, entry.symbol);
        assert.equal(piece.certain, entry.components === 1 && names.length === 1, entry.symbol);
    }
    const tangled = buildKnot(catalogEntry('tangledCircle'));
    assert.deepEqual(identify(1, findCrossings(tangled, FRONT))[0].entries[0].symbol, '0₁');
});

test('entre los nudos de hasta diez cruces, primos o sumas, solo seis pares comparten los dos polinomios', () => {
    const answers = [...table()].filter(([key]) => key.startsWith('1|')).map(([, found]) => found);
    const nameOf = (entries) => entries.map(({symbol}) => symbol).join('#');
    assert.deepEqual(answers.filter((found) => found.length > 1).map((found) => found.map(nameOf).join(' ')).sort(),
        ['10₂₅ 10₅₆', '10₄₀ 10₁₀₃', '5₁ 10₁₃₂', '8₁₆ 10₁₅₆', '8₈ 10₁₂₉', '9₁₂ 4₁#5₂']);
    const primes = answers.flat().filter((entries) => entries.length === 1);
    assert.equal(primes.length, ENCYCLOPEDIA.filter((e) => e.components === 1).length);
    // Hasta ocho cruces: 3+3 y 3+5 (dos) en dos versiones, 3+4 y 4+4 en una
    const crossingsOf = (entries) => entries.reduce((sum, {crossings}) => sum + crossings, 0);
    const sums = answers.flat().filter((entries) => entries.length > 1);
    assert.deepEqual(sums.filter((entries) => crossingsOf(entries) <= 8).map(nameOf).sort(),
        ['3₁#3₁', '3₁#3₁', '3₁#4₁', '3₁#5₁', '3₁#5₁', '3₁#5₂', '3₁#5₂', '4₁#4₁']);
    // Tres tréboles: los tres iguales, o uno distinto
    assert.equal(sums.filter((entries) => nameOf(entries) === '3₁#3₁#3₁').length, 2);
    assert.equal(Math.max(...sums.map(crossingsOf)), COMPLETE_CROSSINGS);
});

/** Trazos al azar, siempre los mismos: curvas suaves con varias vueltas. */
function randomStroke(seed) {
    let state = seed;
    const random = () => (state = state * 48271 % 2147483647) / 2147483647;
    const waves = Array.from({length: 4}, (_, k) => [0, 1].map(() => [
        (random() - 0.5) * 1.6 / Math.sqrt(k + 1), 2 * Math.PI * random(),
    ]));
    return stroke((t) => [0, 1].map((c) =>
        waves.reduce((sum, wave, k) => sum + wave[c][0] * Math.sin((k + 1) * t + wave[c][1]), 0)), 500, 500, 330);
}

test('trazos al azar: la cuerda es la del dibujo, la dirección lo guarda entero, y relajarla no lo cambia', () => {
    let built = 0, tried = 0, crossed = 0;
    for (let seed = 1; seed <= 60; seed++) {
        const drawing = draw(...(seed % 3 ? [randomStroke(seed)] : [randomStroke(seed), randomStroke(seed + 500)]));
        if (!drawing) continue;
        tried++;
        const entry = drawnEntry(drawing);
        if (!entry) continue;
        built++;
        crossed += drawing.crossings.length;
        const read = readDrawing(entry.id);
        assert.deepEqual(read.crossings, drawing.crossings);
        assert.equal(drawingId(read), entry.id);
        assert.deepEqual(findEntry(entry.id).identity, entry.identity);
        if (seed > 20) continue;
        const session = new KnotSession();
        session.load(entry.id);
        session.advance(60, Infinity, () => 0);
        assert.ok(session.measure().intact, String(seed));
    }
    assert.ok(tried > 45 && built >= 0.95 * tried && crossed > 4 * built);
});

test('lo que se dice de cada dibujo', () => {
    const say = (drawing) => knotText(drawnEntry(drawing)).note;
    const one = draw(stroke(trefoil)), rings = draw(stroke(circle, 400, 500, 200), stroke(circle, 600, 500, 200));
    assert.equal(say(one), 'Es este: Trébol (3₁).');
    assert.equal(drawnEntry(one).symbol, '3₁');
    assert.equal(say(flipCrossing(one, 0)), 'No está anudado: es un círculo.');
    assert.match(say(rings), /^Tiene el mismo polinomio de Jones y número de enlace que Enlace de Hopf \(2²₁\)/);
    assert.match(say(draw(stroke(septafoil))), /: Nudo 7₁\.$/);
    assert.equal(drawnEntry(rings).symbol, '');
    assert.match(say(flipCrossing(rings, 0)), /cuerdas sueltas/);
    assert.match(say(draw(stroke(circle, 200, 500, 100), stroke(trefoil, 650, 500, 250))),
        /^Son 2 piezas sueltas\. 1: No está.* 2: Es este/);
    // Con un solo recorrido de cinco cruces no puede ser el 10₁₃₂
    const cinquefoil = (t) => [Math.cos(2 * t), Math.sin(2 * t)].map((v) => v * (1 + 0.4 * Math.cos(5 * t)) / 1.4);
    assert.equal(say(draw(stroke(cinquefoil))), 'Es este: Cinquefoil (5₁).');
    const unknown = {entries: [], others: [], unlinked: false, certain: false};
    assert.match(identityText([{
            ...unknown, components: 1, entries: [findEntry('trefoil')],
            others: [[findEntry('figureEight')]]
        }]),
        /que Trébol \(3₁\), o Ocho \(4₁\):/);
    assert.match(identityText([{...unknown, components: 1}]), /más/);
    assert.match(identityText([{...unknown, components: 2}]), /no está en el catálogo/);
    assert.match(identityText([{
            ...unknown, components: 1, entries: [ENCYCLOPEDIA[1], ENCYCLOPEDIA[1]],
            certain: true
        }]),
        /a continuación/);
});

test('una dirección mal escrita no es de ningún nudo', () => {
    const id = drawingId(draw(stroke(trefoil)));
    for (const wrong of ['', 'drawing-', 'drawing--', `${id}1`, id.slice(0, -1), id.replace('drawing-', 'drawing-zz'),
        id.replace(/-[01]+$/, ''),
        `drawing-${'zzzz'.repeat(8)}-`, `drawing-${'0000'.repeat(8)}-1`, `drawing-${'0a0b'.repeat(5000)}-`]) {
        assert.equal(findEntry(wrong), null, wrong.slice(0, 60));
    }
    assert.ok(findEntry(id));
    assert.equal(findEntry(id), findEntry(id), 'no se arma dos veces');
    for (const {id: known} of CATALOG) assert.equal(readDrawing(known), null);
});
