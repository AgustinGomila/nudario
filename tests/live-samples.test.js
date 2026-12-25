import assert from 'node:assert/strict';
import test from 'node:test';
import {RopeShape} from '../src/render/rope-shape.js';
import {LiveSamples} from '../src/app/live-samples.js';
import {buildKnot, catalogEntry} from '../src/core/knots/catalog.js';

/** Una sesión, un dibujo y un panel de mentira, que anotan lo que reciben. */
function setUp() {
    const knot = buildKnot(catalogEntry('trefoil')), log = [];
    const session = {knot, steps: 0, active: true, graspable: true, shape: {}, shapeFloors: {}};
    const view = {shape: RopeShape.TUBE, halfTurns: 1, ribbonPlane: 'flat'}, renderer = {ribbonTwists: null};
    const samples = new LiveSamples(session, view, renderer, {
        restartShape: () => log.push('restart'), clearTwist: () => log.push('clear'), showShape: () => {
        },
        addShape: () => log.push('shape'), addTwist: () => log.push('twist'),
    });
    /** Lo que se anotó en un cuadro. */
    const at = (time) => {
        log.length = 0;
        samples.update(time);
        return log.join(' ');
    };
    return {session, view, renderer, samples, log, at};
}

test('hay una muestra cada tanto mientras se mueve, y la última al detenerse', () => {
    const {session, samples, log, at} = setUp();
    assert.equal(at(0), 'shape');
    session.steps = 5;
    assert.equal(at(50), '', 'es muy pronto');
    assert.equal(at(100), 'shape');
    assert.equal(at(500), '', 'no se movió');
    session.steps = 6;
    session.active = false;
    assert.equal(at(510), 'shape', 'se detuvo');
    log.length = 0;
    samples.restart();
    assert.deepEqual(log, ['restart', 'clear']);
    assert.equal(at(511), 'shape', 'con otro nudo, enseguida');
});

test('la cinta tiene sus muestras, menos en 4D, y otra cinta no espera', () => {
    const {session, view, renderer, at} = setUp();
    at(0);
    view.shape = RopeShape.RIBBON;
    renderer.ribbonTwists = [0];
    assert.equal(at(10), 'twist');
    assert.equal(at(500), '', 'no se movió');
    view.halfTurns = 2;
    assert.equal(at(510), 'twist', 'es otra cinta');
    session.graspable = false;
    assert.equal(at(520), '', 'en 4D no');
    session.graspable = true;
    session.active = false;
    assert.equal(at(530), 'twist', 'al volver, enseguida');
    view.shape = RopeShape.TUBE;
    assert.equal(at(540), 'clear');
    assert.equal(at(550), '');
});
