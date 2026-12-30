/** Lo que el código nombra de la página y de los estilos existe del otro lado. */
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {test} from 'node:test';
import {Repulsion} from '../src/core/dynamics/relaxer.js';
import {ArcRole} from '../src/core/topology/alexander-steps.js';
import {CATALOG} from '../src/core/knots/catalog.js';
import {findEntry} from '../src/core/knots/entries.js';
import {COLORS} from '../src/core/topology/coloring.js';
import {PracticalKnot} from '../src/core/rope/practical-knots.js';
import {MAX_LOAD, Outcome} from '../src/core/rope/trial.js';
import {RepairOrder} from '../src/core/topology/knot-automaton.js';
import {MoveType} from '../src/core/topology/reidemeister.js';
import {AXES} from '../src/render/projection-room.js';
import {LAYERS} from '../src/ui/active-layers.js';
import {Stage} from '../src/ui/alexander-dialog.js';
import {Layout} from '../src/core/knots/celtic.js';
import {DecorativeKnot, FIRST_TURKS_HEAD, TURKS_HEAD_LIMITS} from '../src/core/knots/decorative.js';
import {Role} from '../src/core/games/knotting-game.js';
import {State} from '../src/ui/decorative-page.js';
import {CARE, Rival} from '../src/ui/game-page.js';
import {Grouping, Kind} from '../src/ui/encyclopedia-page.js';
import {
    colorClass,
    CssClass,
    DecorativeId,
    ElementId,
    EncyclopediaId,
    GameId,
    MOVE_COUNTERS,
    OptionGroup,
    OverlayPage,
    PracticalId,
    roleClass,
    TheoryId,
    Topic,
} from '../src/ui/page.js';
import {CLOSED, VIEWS} from '../src/ui/practical-page.js';
import {ALEXANDER_T, ModulusChoice, RuleChoice} from '../src/ui/automaton-bench.js';
import {STRINGS} from '../src/ui/strings.js';
import {ColorProperty, STORAGE_KEY, ThemeChoice} from '../src/ui/theme.js';
import {TourId, TOURS} from '../src/ui/tours.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const html = read('index.html'), theory = read('theory.html'), encyclopedia = read('encyclopedia.html');
const practical = read('practical-knots.html'), game = read('game.html');
const decorative = read('decorative-knots.html');
const mainCss = read('styles/main.css');
/** Las hojas de estilos de una página, en orden. */
const sheetsOf = (page) => [...page.matchAll(/<link href="(?:\.\.\/)?styles\/([\w-]+)\.css" rel="stylesheet">/g)]
    .map(([, name]) => name);
const css = [...new Set([html, theory, encyclopedia, practical, decorative, game].flatMap(sheetsOf))]
    .map((name) => read(`styles/${name}.css`)).join('');

test('cada página carga las hojas en el mismo orden, y la de pantallas angostas después de las que corrige', () => {
    const all = sheetsOf(html);
    assert.deepEqual([all[0], all.at(-1)], ['main', 'mobile']);
    for (const [name, own] of Object.entries({
        'index.html': [], 'theory.html': ['theory'], 'encyclopedia.html': ['encyclopedia'],
        'practical-knots.html': ['practical'], 'decorative-knots.html': ['practical'],
        'game.html': ['practical', 'game'],
    })) {
        for (const folder of ['', 'en/']) {
            const sheets = sheetsOf(read(folder + name)), shared = sheets.slice(0, sheets.length - own.length);
            assert.deepEqual(sheets.slice(shared.length), own, folder + name);
            const expected = name === 'index.html' ? all : ['main', 'panel', 'dialogs', 'mobile'];
            assert.deepEqual(shared, expected, folder + name);
            assert.deepEqual(shared, all.filter((sheet) => shared.includes(sheet)), folder + name);
        }
    }
});

test('cada id está una sola vez en la página', () => {
    const counters = Object.values(MoveType).map((type) => MOVE_COUNTERS[type]);
    for (const id of [...Object.values(ElementId), ...counters]) {
        assert.equal(html.split(` id="${id}"`).length - 1, 1, id);
    }
    for (const [page, ids] of [
        [theory, TheoryId], [encyclopedia, EncyclopediaId], [practical, PracticalId],
        [decorative, DecorativeId], [game, GameId],
    ]) {
        for (const id of Object.values(ids)) assert.equal(page.split(` id="${id}"`).length - 1, 1, id);
    }
});

test('cada tema de la barra tiene su panel, y uno solo está a la vista', () => {
    const tabs = [...html.matchAll(/<button aria-controls="([^"]*)" aria-selected="([^"]*)" id="([^"]*)" role="tab"/g)];
    const panels = [...html.matchAll(/<section aria-labelledby="([^"]*)"( hidden)? id="([^"]*)" role="tabpanel">/g)];
    assert.ok(tabs.length > 1);
    assert.deepEqual(tabs.map(([, panel, selected, id]) => [id, selected === 'true', panel]),
        panels.map(([, tab, hidden, id]) => [tab, !hidden, id]));
    assert.equal(tabs.filter(([, , selected]) => selected === 'true').length, 1);
    assert.deepEqual(tabs.map(([, panel]) => panel), Object.values(Topic));
});

test('cada «Saber más» lleva a una sección de la teoría', () => {
    const targets = [...html.matchAll(/href="theory\.html#([^"]*)"/g)].map(([, id]) => id);
    assert.equal(targets.length, html.split('class="more-info"').length - 1);
    for (const id of targets) assert.ok(theory.includes(`<section id="${id}">`), id);
});

test('lo que se puede apagar desde el dibujo tiene su etiqueta', () => {
    assert.deepEqual(Object.keys(STRINGS.layers).sort(), [...LAYERS].sort());
});

test('cada paso de un recorrido tiene su texto, y pide cosas que existen', () => {
    assert.deepEqual(Object.keys(TOURS), Object.values(TourId));
    assert.deepEqual(Object.keys(STRINGS.tours), Object.values(TourId));
    for (const [id, {section, steps}] of Object.entries(TOURS)) {
        assert.equal(STRINGS.tours[id].steps.length, steps.length, id);
        assert.ok(theory.includes(`<section id="${section}">`), section);
        for (const {knot, topic, layers, repulsion, numbers} of steps) {
            assert.ok(CATALOG.some((entry) => entry.id === knot), knot);
            assert.ok(Object.values(Topic).includes(topic) && Object.values(Repulsion).includes(repulsion), id);
            for (const layer of layers) assert.ok(LAYERS.includes(layer), layer);
            for (const [control, value] of Object.entries(numbers)) {
                const [tag] = new RegExp(`<input[^>]*id="${control}"[^>]*>`).exec(html);
                const [min, max, by] = ['min', 'max', 'step']
                    .map((name) => Number(new RegExp(`${name}="([^"]*)"`).exec(tag)[1]));
                assert.ok(value >= min && value <= max && Number.isInteger((value - min) / by), `${control}: ${value}`);
            }
        }
    }
});

test('las opciones de la página son los valores del código', () => {
    const values = {
        [OptionGroup.REPULSION]: Object.values(Repulsion), [OptionGroup.ROTATION_AXIS]: AXES,
        [OptionGroup.THEME]: Object.values(ThemeChoice), [OptionGroup.ALEXANDER_STAGE]: Object.values(Stage),
    };
    const inputs = [...html.matchAll(/<input[^>]*>/g)].map(([tag]) => tag);
    for (const group of Object.keys(values)) {
        const found = inputs.filter((tag) => tag.includes(`name="${group}"`))
            .map((tag) => /value="([^"]*)"/.exec(tag)[1]);
        assert.deepEqual(found.sort(), [...values[group]].sort(), group);
    }
    for (const page of [html, theory, encyclopedia, practical, decorative, game]) {
        assert.ok(page.includes(`localStorage.getItem('${STORAGE_KEY}') ?? '${ThemeChoice.AUTO}'`));
    }
    for (const [page, group] of [
        [html, OptionGroup.CELTIC_LAYOUT], [theory, OptionGroup.THEORY_CELTIC_LAYOUT],
    ]) {
        const found = [...page.matchAll(new RegExp(`name="${group}" type="radio" value="([^"]*)"`, 'g'))];
        assert.deepEqual(found.map(([, value]) => value), Object.values(Layout), group);
    }
    const choices = [...theory.matchAll(/<input name="([^"]*)" type="radio"\s+value="([^"]*)">/g)];
    const valuesOf = (group) => choices.filter(([, name]) => name === group).map(([, , value]) => value);
    for (const group of [OptionGroup.THEORY_KNOT, OptionGroup.AUTOMATON_KNOT]) {
        assert.ok(valuesOf(group).length > 1, group);
        for (const id of valuesOf(group)) assert.ok(CATALOG.some((entry) => entry.id === id), id);
    }
    assert.deepEqual(valuesOf(OptionGroup.AUTOMATON_KNOT), Object.keys(ALEXANDER_T));
    assert.deepEqual(valuesOf(OptionGroup.AUTOMATON_RULE), Object.values(RuleChoice));
    assert.deepEqual(valuesOf(OptionGroup.AUTOMATON_MODULUS), Object.values(ModulusChoice));
    assert.deepEqual(valuesOf(OptionGroup.AUTOMATON_ORDER), Object.values(RepairOrder));
});

test('las opciones de la enciclopedia son los valores del código, y cada clasificación tiene sus textos', () => {
    const valuesOf = (pattern) => [...encyclopedia.matchAll(pattern)].map(([, value]) => value);
    assert.deepEqual(valuesOf(/<option value="([^"]*)"/g).sort(), Object.values(Grouping).sort());
    assert.deepEqual(valuesOf(/name="encyclopedia-kind" type="radio"\s+value="([^"]*)"/g).sort(),
        Object.values(Kind).sort());
    for (const grouping of Object.values(Grouping)) {
        assert.ok(STRINGS.encyclopedia.explanations[grouping] && STRINGS.encyclopedia.groups[grouping](1), grouping);
    }
});

test('cada nudo práctico tiene su opción, sus textos, su vista y, si se puede cerrar, un nudo en la app', () => {
    const knots = Object.values(PracticalKnot);
    const values = [...practical.matchAll(/name="practical-knot" type="radio"\s+value="([^"]*)"/g)];
    assert.deepEqual(values.map(([, value]) => value).sort(), [...knots].sort());
    assert.deepEqual(Object.keys(STRINGS.practical.knots).sort(), [...knots].sort());
    assert.deepEqual(Object.keys(VIEWS).sort(), [...knots].sort());
    for (const id of Object.values(CLOSED)) assert.ok(findEntry(id) && STRINGS.knots[id].name, id);
    assert.match(practical, new RegExp(`id="practical-load" max="${MAX_LOAD}"`));
    assert.deepEqual(Object.keys(STRINGS.practical.outcomes).sort(), Object.values(Outcome).sort());
});

test('cada nudo decorativo tiene su opción y sus textos, y la cabeza de turco, sus límites', () => {
    const knots = Object.values(DecorativeKnot), {leads, bights} = TURKS_HEAD_LIMITS;
    const values = [...decorative.matchAll(/name="decorative-knot" type="radio"\s+value="([^"]*)"/g)];
    assert.deepEqual(values.map(([, value]) => value), knots);
    assert.deepEqual(Object.keys(STRINGS.decorative.knots), knots);
    assert.deepEqual(Object.keys(STRINGS.decorative.states), Object.values(State));
    for (const [id, [min, max], value] of [
        [DecorativeId.LEADS, leads, FIRST_TURKS_HEAD.leads], [DecorativeId.BIGHTS, bights, FIRST_TURKS_HEAD.bights],
    ]) {
        const expected = `id="${id}" max="${max}" min="${min}" step="1" type="range"\\s+value="${value}"`;
        assert.match(decorative, new RegExp(expected), id);
    }
});

test('las opciones del juego son los valores del código', () => {
    for (const [group, values] of [
        [OptionGroup.GAME_RIVAL, Object.values(Rival)], [OptionGroup.GAME_ROLE, Object.values(Role)],
        [OptionGroup.GAME_FIRST, Object.values(Role)], [OptionGroup.GAME_LEVEL, Object.keys(CARE)],
    ]) {
        const found = [...game.matchAll(new RegExp(`name="${group}" type="radio"\\s+value="([^"]*)"`, 'g'))];
        assert.deepEqual(found.map(([, value]) => value), values, group);
    }
});

test('el índice de la teoría tiene todos los temas, en orden, y los demás enlaces llevan a alguno', () => {
    const targetsOf = (text) => [...text.matchAll(/href="#([^"]*)"/g)].map(([, id]) => id);
    const sections = [...theory.matchAll(/<section id="([^"]*)"/g)].map(([, id]) => id);
    assert.deepEqual(targetsOf(/<details id="theory-index".*?<\/details>/s.exec(theory)[0]), sections);
    for (const id of targetsOf(theory)) assert.ok(sections.includes(id), id);
});

test('las páginas que se abren sobre el simulador existen, tienen nombre y son del sitio', () => {
    for (const page of Object.values(OverlayPage)) {
        assert.ok(read(`${page}.html`).includes('class="standalone"'), page);
        assert.ok(STRINGS.overlay[page], page);
        assert.ok(html.split(`href="${page}.html"`).length > 2, `${page}: en la barra y en la ventana`);
        assert.equal(findEntry(page), null, `${page}: no puede llamarse como un nudo`);
    }
});

test('cada clase y cada color están en los estilos', () => {
    for (const name of [...Object.values(CssClass), ...Object.values(ArcRole).map(roleClass),
        ...Array.from({length: COLORS}, (_, color) => colorClass(color))]) {
        assert.match(css, new RegExp(`\\.${name}(?![\\w-])`), name);
    }
    for (const name of Object.values(ColorProperty).flat()) assert.match(mainCss, new RegExp(`${name}:`), name);
});

test('cada papel de un arco tiene su término en la ecuación', () => {
    for (const role of Object.values(ArcRole)) assert.ok(STRINGS.alexander.equation[role], role);
});

test('los ids se buscan por su nombre en page.js, no con un texto suelto', () => {
    const files = readdirSync(new URL('../src', import.meta.url), {recursive: true}).filter((f) => f.endsWith('.js'));
    for (const file of files) {
        assert.doesNotMatch(read(`src/${file}`), /(getElementById|findElement|_element|_text)\((document, )?['"`]/,
            file);
    }
});
