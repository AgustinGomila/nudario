import assert from 'node:assert/strict';
import test from 'node:test';
import {RopeShape} from '../src/render/rope-shape.js';
import {LiveSamples} from '../src/app/live-samples.js';
import {buildKnot, catalogEntry} from '../src/core/knots/catalog.js';

/** Una sesión, un dibujo y un panel de mentira, que anotan lo que reciben. */
function setUp() {
    const knot = buildKnot(catalogEntry('trefoil')), log = [];
    const session = {knot, steps: 0, active: true, graspable: true, shapeFloors: {}};
    /** Cuadros que lleva contar una muestra. */
    session.frames = 1;
    session.startShape = () => {
        let left = session.frames;
        return {step: session.steps, turns: 2, areas: {crossings: 3, writhes: [0], advance: () => --left === 0}};
    };
    const view = {shape: RopeShape.TUBE, halfTurns: 1, ribbonPlane: 'flat'}, renderer = {ribbonTwists: null};
    const panel = {
        showsLive: true,
        restartShape: () => log.push('restart'),
        clearTwist: () => log.push('clear'),
        showShape: () => {
        },
        addShape: ({step}) => log.push(step === session.steps ? 'shape' : `shape ${step}`),
        addTwist: () => log.push('twist'),
    }, samples = new LiveSamples(session, view, renderer, panel);
    /** Lo que se anotó en un cuadro. */
    const at = (time) => {
        log.length = 0;
        samples.update(time);
        return log.join(' ');
    };
    return {session, view, renderer, panel, samples, log, at};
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

test('una muestra larga lleva varios cuadros, y es de cuando empezó', () => {
    const {session, at} = setUp();
    session.frames = 3;
    assert.equal(at(0), '');
    session.steps = 5;
    assert.equal(at(10), '');
    assert.equal(at(20), 'shape 0');
    assert.equal(at(100), '', 'empieza la otra');
    session.graspable = false;
    assert.equal(at(110), '', 'en 4D se abandona');
    session.graspable = true;
    session.frames = 1;
    assert.equal(at(120), '', 'y se espera a la próxima');
    session.steps = 6;
    assert.equal(at(200), 'shape');
});

test('con la ventana plegada toma solo la primera, y al abrirla sigue enseguida', () => {
    const {session, view, renderer, panel, at} = setUp();
    panel.showsLive = false;
    view.shape = RopeShape.RIBBON;
    renderer.ribbonTwists = [0];
    assert.equal(at(0), 'shape twist', 'dónde empezó');
    session.steps = 5;
    assert.equal(at(1000), '');
    panel.showsLive = true;
    assert.equal(at(1010), 'shape twist');
});
