/** La dirección y la ventana, con un navegador de mentira: solo su historial. */
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Navigation} from '../src/app/navigation.js';
import {CATALOG} from '../src/core/knots/catalog.js';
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
    assert.equal(open('#nudo-8-5').id, 'nudo-8-5');
    for (const hash of ['', '#no-existe']) assert.equal(open(hash).hash, `#${CATALOG[0].id}`);
});

test('abrir y cerrar la ventana no vuelve a cargar el nudo', () => {
    const app = open('#hopf');
    for (const close of [() => app.navigation.close(), () => app.travel(-1)]) {
        app.navigation.open(ENCYCLOPEDIA, '');
        assert.deepEqual([app.page, app.hash], [ENCYCLOPEDIA, '#enciclopedia']);
        app.navigation.open(THEORY, 'colores');
        assert.deepEqual([app.page, app.hash], ['teoria/colores', '#teoria/colores']);
        close();
        assert.deepEqual([app.page, app.hash], [null, '#hopf']);
    }
    assert.deepEqual(app.loads, ['hopf']);
});

test('entrar directo a una página: detrás queda un nudo, y cerrarla no sale del sitio', () => {
    const app = open('#teoria/seifert');
    assert.deepEqual([app.page, app.id, app.hash], ['teoria/seifert', CATALOG[0].id, '#teoria/seifert']);
    app.navigation.close();
    assert.deepEqual([app.page, app.hash], [null, `#${CATALOG[0].id}`]);
});

test('elegir un nudo en la ventana la cierra, y «Atrás» vuelve al anterior', () => {
    const app = open('#hopf');
    app.navigation.open(ENCYCLOPEDIA, '');
    app.navigation.showKnot('nudo-8-18');
    assert.deepEqual([app.page, app.id, app.hash], [null, 'nudo-8-18', '#nudo-8-18']);
    app.travel(-1);
    assert.deepEqual([app.page, app.id], [null, 'hopf']);
});
