/** Pulsos que viajan por la cuerda: su forma, su velocidad y su altura. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KnotSession} from '../src/app/knot-session.js';
import {Phase} from '../src/app/knot-modes.js';
import {Relaxer, Repulsion} from '../src/core/dynamics/relaxer.js';
import {Wave} from '../src/core/dynamics/wave.js';
import {cross, dot, unit} from '../src/core/geometry/vectors.js';
import {buildKnot, catalogEntry} from '../src/core/knots/catalog.js';
import {Knot} from '../src/core/knots/knot.js';

const SHAPE = Object.freeze({amplitude: 1, length: 20, period: 200, pulses: 1});
const ROPE = Object.freeze({inertia: 0.9, stiffness: 0.05});
const VERTICES = 200;

const circle = () => Knot.fromCurves([Array.from({length: VERTICES}, (_, i) => {
    const angle = 2 * Math.PI * i / VERTICES;
    return [Math.cos(angle), Math.sin(angle), 0];
})], VERTICES);
const at = (array, i) => [...array.subarray(3 * i, 3 * i + 3)];
const alongAt = ({positions, next, previous}, i) => {
    const before = at(positions, previous[i]);
    return unit(at(positions, next[i]).map((v, c) => v - before[c]));
};
/** La fuerza de un solo paso, después de `steps`. */
const forceAfter = (knot, shape, steps) => {
    const wave = new Wave(knot);
    let force = null;
    for (let k = 0; k < steps; k++) wave.push(force = new Float64Array(3 * knot.vertexCount), shape, ROPE);
    return force;
};
const crest = (force) => {
    const sizes = Array.from({length: force.length / 3}, (_, i) => Math.hypot(...at(force, i)));
    return sizes.indexOf(Math.max(...sizes));
};

test('el pulso avanza un largo de onda por período, y es más alto en el medio', () => {
    for (const steps of [1, 200, 1000, 2100]) {
        const force = forceAfter(circle(), SHAPE, steps), expected = Math.round(steps * 0.1) % VERTICES;
        const gap = Math.abs(crest(force) - expected);
        assert.ok(Math.min(gap, VERTICES - gap) <= 1, `${steps}: ${crest(force)}`);
        const size = (away) => Math.hypot(...at(force, (expected + away + VERTICES) % VERTICES));
        assert.ok(size(0) > size(10) && size(10) > size(20) && size(60) < 1e-3 * size(0));
    }
});

test('varios pulsos van a la misma distancia', () => {
    const force = forceAfter(circle(), {...SHAPE, pulses: 4}, 1), first = crest(force);
    for (const k of [1, 2, 3]) {
        const other = Math.hypot(...at(force, (first + 50 * k) % VERTICES));
        assert.ok(Math.abs(other / Math.hypot(...at(force, first)) - 1) < 1e-6);
    }
});

test('empuja de costado, y se enrosca una vuelta por largo de onda, sin saltos al cerrar la cuerda', () => {
    for (const id of ['trefoil', 'figureEight', 'whitehead']) {
        const knot = buildKnot(catalogEntry(id)), {count} = knot.components[0];
        // Una onda ancha, con el pulso justo donde empieza y termina la cuerda
        const force = forceAfter(knot, SHAPE, 1);
        let turned = 0;
        for (let i = 0; i < 20; i++) {
            const a = (i - 10 + count) % count, b = knot.next[a], along = alongAt(knot, a);
            assert.ok(Math.abs(dot(unit(at(force, a)), along)) < 1e-9, 'de costado');
            const [from, to] = [unit(at(force, a)), unit(at(force, b))];
            const step = Math.atan2(dot(cross(from, to), along), dot(from, to));
            assert.ok(step > 0 && step < 1, `${id}, ${a}: ${step}`);
            turned += step;
        }
        assert.ok(Math.abs(turned / (2 * Math.PI) - 1) < 0.25, `${id}: ${turned}`);
    }
});

test('la cresta se acerca a la altura pedida, con ondas lentas, rápidas, largas o cortas', () => {
    for (const change of [{}, {period: 600}, {period: 80}, {length: 12}]) {
        const shape = {...SHAPE, ...change}, relaxer = new Relaxer(circle()), {knot} = relaxer;
        // Un círculo quieto: lo que se separa del plano es la onda
        relaxer.repulsion = null;
        relaxer.wave = shape;
        let highest = 0;
        for (let k = 0; k < 600; k++) {
            relaxer.step();
            if (k > 300) highest = Math.max(highest, ...knot.positions.filter((_, a) => a % 3 === 2).map(Math.abs));
        }
        assert.ok(highest > 0.5 && highest < 2, `${JSON.stringify(change)}: ${highest}`);
    }
});

test('con pulsos no se da por acomodado; sin ellos, o en pausa, se queda quieto', () => {
    const session = new KnotSession();
    session.load('trefoil');
    session.adjustRope({diameter: 0.72, waveAmplitude: 1.5});
    session.advance(3000, Infinity);
    assert.equal(session.phase, Phase.RELAXING);
    assert.ok(session.measure().intact);
    session.relaxing = false;
    assert.equal(session.active, false);
    session.relaxing = true;
    session.adjustRope({waveAmplitude: 0});
    session.advance(6000, Infinity);
    assert.equal(session.phase, Phase.SETTLED);
});

test('la onda de una sola cuerda no empuja a las otras, pero la repulsión pareja las mueve sin que se toquen', () => {
    const force = forceAfter(buildKnot(catalogEntry('hopf')), {...SHAPE, isSingle: true}, 50);
    const knot = buildKnot(catalogEntry('borromean')), relaxer = new Relaxer(knot), first = knot.components[0].count;
    const hopf = buildKnot(catalogEntry('hopf')).components[0].count;
    assert.ok(force.subarray(0, 3 * hopf).some((v) => v !== 0) && force.subarray(3 * hopf).every((v) => v === 0));

    relaxer.repulsion = Repulsion.EVEN;
    for (let k = 0; k < 3000; k++) relaxer.step();
    Object.assign(relaxer, {inertia: 0.98, wave: {amplitude: 1.5, length: 12, period: 60, pulses: 1, isSingle: true}});
    /** Cuánto se mueve en promedio un vértice de las otras cuerdas en cada paso. */
    let nearest = Infinity;
    const moved = (steps) => {
        let total = 0;
        for (let k = 0; k < steps; k++) {
            const before = knot.positions.slice();
            relaxer.step();
            for (let i = first; i < knot.vertexCount; i++) {
                const point = at(knot.positions, i);
                total += Math.hypot(...point.map((v, c) => v - before[3 * i + c]));
                if (k % 20) continue;
                for (let j = 0; j < first; j++) {
                    nearest = Math.min(nearest, Math.hypot(...at(knot.positions, j).map((v, c) => v - point[c])));
                }
            }
        }
        return total / steps / (knot.vertexCount - first);
    };
    const pushed = moved(1000);
    assert.ok(pushed > 0.02, `${pushed}`);
    assert.ok(nearest > 2, `lejos de apoyarse, que es a 0,74: ${nearest}`);
    relaxer.wave = null;
    moved(1500);
    const later = moved(100);
    assert.ok(later < pushed / 5, `sin la onda se apaga: ${later}`);
});
