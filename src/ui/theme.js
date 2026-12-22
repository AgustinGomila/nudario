/** theme.js — Lee del CSS los colores que también usa el dibujo 3D: se definen en un solo lugar. */

/**
 * @param {Document} document
 * @returns {{background: number[], strands: number[][], strandsCss: string[], arcs: number[][], signs: number[][], wall: number[], grid: number[]}} RGB 0..1
 */
export function readTheme(document) {
    const style = getComputedStyle(document.documentElement);
    const read = (name) => style.getPropertyValue(name).trim();
    const strandsCss = ['--strand-1', '--strand-2', '--strand-3'].map(read);
    return {
        background: parseHex(read('--stage')), wall: parseHex(read('--wall')), grid: parseHex(read('--wall-grid')),
        strands: strandsCss.map(parseHex), strandsCss,
        signs: ['--sign-plus', '--sign-minus'].map((name) => parseHex(read(name))),
        arcs: ['--arc-1', '--arc-2', '--arc-3'].map((name) => parseHex(read(name))),
    };
}

function parseHex(css) {
    const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(css);
    if (!match) throw new Error(`Color inválido: "${css}" (se espera #rrggbb)`);
    return match.slice(1).map((v) => parseInt(v, 16) / 255);
}
