/**
 * theme.js — Tema claro u oscuro, y los colores del CSS que también usa el dibujo 3D: se definen en
 * un solo lugar, styles/main.css.
 */

/** La misma clave se lee en index.html antes de dibujar la página, para que no parpadee. */
const STORAGE_KEY = 'nudario-theme';

/** @enum {string} — AUTO: el del sistema */
export const ThemeChoice = Object.freeze({AUTO: 'auto', LIGHT: 'light', DARK: 'dark'});

/** @param {Document} document @returns {string} ThemeChoice */
export function themeChoice(document) {
    const {theme} = document.documentElement.dataset;
    return Object.values(ThemeChoice).includes(theme) ? theme : ThemeChoice.AUTO;
}

/** @param {Document} document @param {string} choice — ThemeChoice */
export function chooseTheme(document, choice) {
    document.documentElement.dataset.theme = choice;
    try {
        localStorage.setItem(STORAGE_KEY, choice);
    } catch { /* sin almacenamiento, dura hasta cerrar la página */
    }
}

/**
 * Colores del tema en uso, RGB 0..1; `strandsCss`, como texto CSS.
 * @param {Document} document
 * @returns {{background: number[], strands: number[][], strandsCss: string[], arcs: number[][], signs: number[][],
 *   seifert: number[][], arrow: number[], wall: number[], grid: number[]}}
 */
export function readTheme(document) {
    // light-dark() se resuelve recién al usarse en una propiedad: hace falta un elemento
    const probe = document.createElement('span'), declared = getComputedStyle(document.documentElement);
    document.body.append(probe);
    const css = (name) => {
        if (!declared.getPropertyValue(name)) throw new Error(`Falta el color ${name} en el CSS`);
        probe.style.color = `var(${name})`;
        return getComputedStyle(probe).color;
    };
    const rgb = (name) => parseRgb(css(name));
    const strandsCss = ['--strand-1', '--strand-2', '--strand-3'].map(css);
    const theme = {
        background: rgb('--stage'), wall: rgb('--wall'), grid: rgb('--wall-grid'),
        strands: strandsCss.map(parseRgb), strandsCss,
        arcs: ['--arc-1', '--arc-2', '--arc-3'].map(rgb),
        signs: ['--sign-plus', '--sign-minus'].map(rgb), arrow: rgb('--arrow'),
        seifert: ['--seifert-front', '--seifert-back'].map(rgb),
    };
    probe.remove();
    return theme;
}

/**
 * Componentes 0..1 de un color.
 * @param {string} css — `rgb(r, g, b)`
 */
function parseRgb(css) {
    const match = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(css);
    if (!match) throw new Error(`Color inválido: "${css}" (se espera uno opaco)`);
    return match.slice(1).map((v) => Number(v) / 255);
}
