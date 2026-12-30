/** Los idiomas dicen lo mismo en los mismos lugares: iguales claves, iguales páginas. */
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {test} from 'node:test';
import {Language, LANGUAGE_KEY, pageLanguage} from '../src/ui/language.js';
import {STRINGS, TRANSLATIONS} from '../src/ui/strings.js';

const ROOT = new URL('../', import.meta.url);
const PAGES = ['index.html', 'theory.html', 'encyclopedia.html', 'practical-knots.html', 'decorative-knots.html',
    'game.html'];
const read = (path) => readFileSync(new URL(path, ROOT), 'utf8');
/** Letras y signos que el inglés no usa; «Español» es el nombre del enlace. */
const SPANISH_ONLY = /[áéíóúñ¿¡«»]/i;

/** Rutas de todo lo que hay, con su tipo: `tours.trefoil.steps.0: string`. */
function shapeOf(value, path = '') {
    if (typeof value === 'function') return [`${path}: function/${value.length}`];
    if (typeof value !== 'object') return [`${path}: ${typeof value}`];
    return Object.keys(value).sort().flatMap((key) => shapeOf(value[key], path ? `${path}.${key}` : key));
}

/** Cada texto fijo. */
function textsOf(value) {
    if (typeof value === 'string') return [value];
    return typeof value === 'object' ? Object.values(value).flatMap(textsOf) : [];
}

/** El cuerpo sin textos: etiquetas y atributos en orden, sin lo que se traduce ni los enlaces de idioma. */
function skeletonOf(html) {
    const body = html.slice(html.indexOf('<body')).replace(/<!--.*?-->/gs, '')
        .replace(/<a [^>]*hreflang[^>]*>/g, '<a>');
    return [...body.matchAll(/<[^>]+>/g)].map(([tag]) => tag.replace(/\s+/g, ' ')
        .replace(/ (aria-label|title)="[^"]*"/g, ' $1'));
}

test('cada idioma tiene los mismos textos', () => {
    assert.deepEqual(Object.keys(TRANSLATIONS), Object.values(Language));
    for (const language of Object.values(Language)) {
        assert.deepEqual(shapeOf(TRANSLATIONS[language]), shapeOf(TRANSLATIONS[Language.ES]), language);
    }
});

test('sin página, los textos son los de español', () => {
    assert.equal(STRINGS, TRANSLATIONS[Language.ES]);
    assert.equal(pageLanguage({documentElement: {lang: 'en'}}), Language.EN);
    assert.equal(pageLanguage({documentElement: {lang: 'fr'}}), Language.ES);
});

test('no queda español en los textos en inglés', () => {
    for (const text of textsOf(TRANSLATIONS[Language.EN])) assert.doesNotMatch(text, SPANISH_ONLY);
    for (const page of PAGES) {
        const html = read(`en/${page}`).replace(/<script>.*?<\/script>/gs, '').replace(/>Español</g, '><')
            .replace(/István\s+Fáry/g, '');
        assert.doesNotMatch(html, SPANISH_ONLY, page);
    }
});

test('cada página en inglés tiene la misma estructura que la de español', () => {
    for (const page of PAGES) {
        assert.ok(read(page).includes('<html lang="es">') && read(`en/${page}`).includes('<html lang="en">'), page);
        assert.deepEqual(skeletonOf(read(`en/${page}`)), skeletonOf(read(page)), page);
    }
});

test('cada página enlaza a la del otro idioma, y la de español recuerda la elección', () => {
    for (const page of PAGES) {
        const spanish = read(page), english = read(`en/${page}`);
        assert.ok(spanish.includes(`<a href="en/${page}" hreflang="en" lang="en">`), page);
        assert.ok(english.includes(`<a href="../${page}" hreflang="es" lang="es">`), page);
        assert.ok(spanish.includes(`localStorage.getItem('${LANGUAGE_KEY}')`), page);
        assert.ok(spanish.includes(`location.replace(\`en/${page}`), page);
        assert.ok(!english.includes('location.replace'), page);
    }
});

test('los archivos que piden las páginas en inglés existen', () => {
    for (const page of PAGES) {
        for (const [, path] of read(`en/${page}`).matchAll(/(?:href|src)="(?!https:)([^"#]+)/g)) {
            assert.ok(existsSync(new URL(path, new URL('en/', ROOT))), `${page}: ${path}`);
        }
    }
});

test('cada README lleva al otro con su bandera', () => {
    for (const [from, to, flag] of [['README.md', 'README.en.md', 'gb'], ['README.en.md', 'README.md', 'es']]) {
        const text = read(from);
        assert.ok(text.includes(`<a href="${to}"`) && text.includes(`src="docs/flags/${flag}.svg"`), from);
        assert.ok(existsSync(new URL(`docs/flags/${flag}.svg`, ROOT)), flag);
    }
});
