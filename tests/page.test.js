/** Lo que el código nombra de la página y de los estilos existe del otro lado. */
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {test} from 'node:test';
import {Repulsion} from '../src/core/dynamics/relaxer.js';
import {ArcRole} from '../src/core/topology/alexander-steps.js';
import {MoveType} from '../src/core/topology/reidemeister.js';
import {AXES} from '../src/render/projection-room.js';
import {Stage} from '../src/ui/alexander-dialog.js';
import {CssClass, ElementId, MOVE_COUNTERS, OptionGroup, roleClass} from '../src/ui/page.js';
import {STRINGS} from '../src/ui/strings.js';
import {ColorProperty, STORAGE_KEY, ThemeChoice} from '../src/ui/theme.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const html = read('index.html'), css = read('styles/main.css');

test('cada id está una sola vez en la página', () => {
    const counters = Object.values(MoveType).map((type) => MOVE_COUNTERS[type]);
    for (const id of [...Object.values(ElementId), ...counters]) {
        assert.equal(html.split(` id="${id}"`).length - 1, 1, id);
    }
});

test('las opciones de la página son los valores del código', () => {
    const values = {
        [OptionGroup.REPULSION]: Object.values(Repulsion), [OptionGroup.ROTATION_AXIS]: AXES,
        [OptionGroup.THEME]: Object.values(ThemeChoice), [OptionGroup.ALEXANDER_STAGE]: Object.values(Stage),
    };
    const inputs = [...html.matchAll(/<input[^>]*>/g)].map(([tag]) => tag);
    for (const group of Object.values(OptionGroup)) {
        const found = inputs.filter((tag) => tag.includes(`name="${group}"`)).map((tag) => /value="([^"]*)"/.exec(tag)[1]);
        assert.deepEqual(found.sort(), [...values[group]].sort(), group);
    }
    assert.ok(html.includes(`localStorage.getItem('${STORAGE_KEY}') ?? '${ThemeChoice.AUTO}'`));
});

test('cada clase y cada color están en los estilos', () => {
    for (const name of [...Object.values(CssClass), ...Object.values(ArcRole).map(roleClass)]) {
        assert.match(css, new RegExp(`\\.${name}(?![\\w-])`), name);
    }
    for (const name of Object.values(ColorProperty).flat()) assert.match(css, new RegExp(`${name}:`), name);
});

test('cada papel de un arco tiene su término en la ecuación', () => {
    for (const role of Object.values(ArcRole)) assert.ok(STRINGS.alexander.equation[role], role);
});

test('los ids se buscan por su nombre en page.js, no con un texto suelto', () => {
    for (const file of readdirSync(new URL('../src', import.meta.url), {recursive: true}).filter((f) => f.endsWith('.js'))) {
        assert.doesNotMatch(read(`src/${file}`), /(getElementById|findElement|_element|_text)\((document, )?['"`]/, file);
    }
});
