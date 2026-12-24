/** La dirección y la ventana, con un navegador de mentira: solo su historial. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Navigation} from '../src/app/navigation.js';
import {CATALOG} from '../src/core/knots/catalog.js';
import {movedPage} from '../src/ui/old-addresses.js';
import {OverlayPage} from '../src/ui/page.js';

const {ENCYCLOPEDIA, THEORY} = OverlayPage;

/** @param {string} hash — la dirección al entrar */
function open(hash) {
    const entries = [{hash, state: null}], listeners = [], loads = [];
    let at = 0, id = null, page = null;
    const travel = (steps) => {
        at += steps;
        listeners.forEach((listener) => listener());
    };
    const window = {
        location: {
            get hash() {
                return entries[at].hash;
            }
        },
        history: {
            get state() {
                return entries[at].state;
            },
            pushState: (state, _, address) => entries.splice(++at, Infinity, {hash: address, state}),
            replaceState: (state, _, address) => {
                entries[at] = {hash: address, state};
            },
            back: () => travel(-1),
        },
        addEventListener: (_, listener) => listeners.push(listener),
    };
    const navigation = new Navigation(window, {
        currentId: () => id, isOpen: () => page !== null,
        load: (next) => {
            id = next;
            loads.push(next);
            navigation.update();
        },
        show: (name, section) => {
            page = section ? `${name}/${section}` : name;
        },
        hide: () => {
            page = null;
        },
    });
    navigation.follow();
    return {
        navigation, loads, travel, get hash() {
            return window.location.hash;
        }, get id() {
            return id;
        },
        get page() {
            return page;
        }
    };
}

test('al entrar: el nudo de la dirección, o el primero', () => {
    assert.equal(open('#knot-8-5').id, 'knot-8-5');
    for (const hash of ['', '#no-existe']) assert.equal(open(hash).hash, `#${CATALOG[0].id}`);
});

test('abrir y cerrar la ventana no vuelve a cargar el nudo', () => {
    const app = open('#hopf');
    for (const close of [() => app.navigation.close(), () => app.travel(-1)]) {
        app.navigation.open(ENCYCLOPEDIA, '');
        assert.deepEqual([app.page, app.hash], [ENCYCLOPEDIA, '#encyclopedia']);
        app.navigation.open(THEORY, 'colors');
        assert.deepEqual([app.page, app.hash], ['theory/colors', '#theory/colors']);
        close();
        assert.deepEqual([app.page, app.hash], [null, '#hopf']);
    }
    assert.deepEqual(app.loads, ['hopf']);
});

test('entrar directo a una página: detrás queda un nudo, y cerrarla no sale del sitio', () => {
    const app = open('#theory/seifert');
    assert.deepEqual([app.page, app.id, app.hash], ['theory/seifert', CATALOG[0].id, '#theory/seifert']);
    app.navigation.close();
    assert.deepEqual([app.page, app.hash], [null, `#${CATALOG[0].id}`]);
});

test('las direcciones viejas, en español, llevan a lo mismo', () => {
    for (const [old, current] of [['nudo-8-5', 'knot-8-5'], ['enlace-7-2-6', 'link-7-2-6'], ['toro-3-5', 'torus-3-5'],
        ['suma-3-1-3-1e', 'sum-3-1-3-1e'], ['trenza-3-aBaB', 'braid-3-aBaB'],
        ['celtico-rueda-3x1-000', 'celtic-wheel-3x1-000']]) {
        const app = open(`#${old}`);
        assert.deepEqual([app.id, app.hash], [current, `#${current}`]);
    }
    const app = open('#teoria/colores');
    assert.deepEqual([app.page, app.hash], ['theory/colors', '#theory/colors']);
    for (const [old, page] of [['enciclopedia', ENCYCLOPEDIA], ['nudos-practicos', OverlayPage.PRACTICAL],
        ['juego', OverlayPage.GAME], ['teoria', THEORY]]) {
        assert.equal(open(`#${old}`).page, page);
        for (const file of [old, `${old}.html`]) assert.equal(movedPage(file, ''), `${page}.html`);
    }
    assert.equal(movedPage('teoria.html', '#relajacion'), 'theory.html#relaxation');
    assert.equal(movedPage('teoria.html', '#jones'), 'theory.html#jones');
    for (const file of ['', 'theory.html', 'no-existe.html', 'constructor']) assert.equal(movedPage(file, ''), null);
});

test('elegir un nudo en la ventana la cierra, y «Atrás» vuelve al anterior', () => {
    const app = open('#hopf');
    app.navigation.open(ENCYCLOPEDIA, '');
    app.navigation.showKnot('knot-8-18');
    assert.deepEqual([app.page, app.id, app.hash], [null, 'knot-8-18', '#knot-8-18']);
    app.travel(-1);
    assert.deepEqual([app.page, app.id], [null, 'hopf']);
});
