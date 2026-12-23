/** Las opciones guardadas: vuelven las que se eligieron, y lo que no sirve se ignora. */
import assert from 'node:assert/strict';
import {beforeEach, test} from 'node:test';
import {DEFAULT_SETTINGS, rememberSetting, savedSettings, SETTINGS_KEY} from '../src/ui/settings.js';

const stored = new Map();
const storage = {getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => void stored.set(key, value)};
const useStorage = (value) => Object.defineProperty(globalThis, 'localStorage', {value, configurable: true});

beforeEach(() => {
    stored.clear();
    useStorage(storage);
});

test('sin nada guardado, los valores iniciales', () => {
    assert.deepEqual(savedSettings(), {...DEFAULT_SETTINGS});
});

test('vuelve lo elegido, y se guarda solo eso', () => {
    rememberSetting('radius', 0.8);
    rememberSetting('seifert', true);
    rememberSetting('repulsion', 'far');
    assert.deepEqual(savedSettings(), {...DEFAULT_SETTINGS, radius: 0.8, seifert: true, repulsion: 'far'});
    assert.deepEqual(JSON.parse(stored.get(SETTINGS_KEY)), {radius: 0.8, seifert: true, repulsion: 'far'});
});

test('lo que no se entiende se ignora, sin perder el resto', () => {
    stored.set(SETTINGS_KEY, JSON.stringify(
        {radius: 'ancha', walls: 1, rotationAxis: 'w', repulsion: null, constructor: 1, signs: true}));
    assert.deepEqual(savedSettings(), {...DEFAULT_SETTINGS, signs: true});
    for (const text of ['{', 'null', '3', '[]']) {
        stored.set(SETTINGS_KEY, text);
        assert.deepEqual(savedSettings(), {...DEFAULT_SETTINGS}, text);
    }
});

test('sin almacenamiento la app anda igual', () => {
    const refuse = () => {
        throw new Error('bloqueado');
    };
    useStorage({getItem: refuse, setItem: refuse});
    rememberSetting('radius', 0.8);
    assert.deepEqual(savedSettings(), {...DEFAULT_SETTINGS});
});
