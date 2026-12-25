/**
 * theme.js — Tema claro u oscuro, y los colores del CSS que también usa el dibujo 3D: se definen en
 * un solo lugar, styles/main.css.
 */

/** La misma clave se lee en index.html antes de dibujar la página, para que no parpadee. */
export const STORAGE_KEY = 'nudario-theme';

/** @enum {string} — AUTO: el del sistema */
export const ThemeChoice = Object.freeze({AUTO: 'auto', LIGHT: 'light', DARK: 'dark'});

/** Propiedades de styles/main.css con los colores que usa el dibujo; las listas, en el orden de sus índices. */
export const ColorProperty = Object.freeze({
    BACKGROUND: '--stage', WALL: '--wall', GRID: '--wall-grid', DIAGRAM: '--diagram', ARROW: '--arrow',
    PANEL: '--panel', MARBLE: '--marble', PAINTED_ARROW: '--painted-arrow',
    // Tantos como MAX_COLORS (render/strand-color.js)
    STRANDS: Object.freeze(['--strand-1', '--strand-2', '--strand-3', '--strand-4', '--strand-5', '--strand-6',
        '--strand-7', '--strand-8']),
    ARCS: Object.freeze(['--arc-1', '--arc-2', '--arc-3']),
    SIGNS: Object.freeze(['--sign-plus', '--sign-minus']),
    SEIFERT: Object.freeze(['--seifert-front', '--seifert-back']),
    HEIGHTS: Object.freeze(['--height-below', '--height-zero', '--height-above']),
    TENSIONS: Object.freeze(['--tension-low', '--tension-middle', '--tension-high']),
    CURVATURES: Object.freeze(['--curvature-low', '--curvature-middle', '--curvature-high']),
    STRIPE: '--stripe', POST: '--post',
});
/** El color de la barra del celular, arriba de la página. */
const BAR_COLOR = 'meta[name="theme-color"]';
/** Valor máximo de cada componente en CSS. */
const MAX_CHANNEL = 255;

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
 * Avisa cuando cambia el tema: el del sistema, o el elegido en otra pestaña o en la app que contiene a esta página.
 * @param {Document} document
 * @param {() => void} onChange
 */
export function watchTheme(document, onChange) {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', onChange);
    document.defaultView.addEventListener('storage', ({key, newValue}) => {
        if (key !== STORAGE_KEY) return;
        document.documentElement.dataset.theme = newValue ?? ThemeChoice.AUTO;
        onChange();
    });
}

/**
 * Colores del tema en uso, RGB 0..1; `strandsCss` y `panelCss`, como texto CSS.
 * @param {Document} document
 * @returns {{background: number[], strands: number[][], strandsCss: string[], arcs: number[][], signs: number[][],
 *   seifert: number[][], heights: number[][], tensions: number[][], curvatures: number[][],
 *   stripe: number[], post: number[], arrow: number[], paintedArrow: number[], marble: number[], wall: number[],
 *   grid: number[], diagram: number[], panelCss: string}}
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
    const strandsCss = ColorProperty.STRANDS.map(css);
    const theme = {
        background: rgb(ColorProperty.BACKGROUND), wall: rgb(ColorProperty.WALL), grid: rgb(ColorProperty.GRID),
        diagram: rgb(ColorProperty.DIAGRAM),
        strands: strandsCss.map(parseRgb), strandsCss,
        arcs: ColorProperty.ARCS.map(rgb),
        signs: ColorProperty.SIGNS.map(rgb), arrow: rgb(ColorProperty.ARROW),
        paintedArrow: rgb(ColorProperty.PAINTED_ARROW), marble: rgb(ColorProperty.MARBLE),
        seifert: ColorProperty.SEIFERT.map(rgb), heights: ColorProperty.HEIGHTS.map(rgb),
        tensions: ColorProperty.TENSIONS.map(rgb), curvatures: ColorProperty.CURVATURES.map(rgb),
        stripe: rgb(ColorProperty.STRIPE), post: rgb(ColorProperty.POST),
        panelCss: css(ColorProperty.PANEL),
    };
    probe.remove();
    return theme;
}

/**
 * Pinta la barra del celular como la de la app. La página trae los colores del sistema; acá, los del tema elegido.
 * @param {Document} document
 * @param {string} color — CSS
 */
export function paintBar(document, color) {
    for (const meta of document.querySelectorAll(BAR_COLOR)) meta.content = color;
}

/**
 * Componentes 0..1 de un color.
 * @param {string} css — `rgb(r, g, b)`
 */
function parseRgb(css) {
    const match = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(css);
    if (!match) throw new Error(`Color inválido: "${css}" (se espera uno opaco)`);
    return match.slice(1).map((v) => Number(v) / MAX_CHANNEL);
}
