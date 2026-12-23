/** solid-files.js — Un sólido como archivo STL u OBJ. */

/**
 * STL binario: encabezado, cantidad de triángulos, y por cada uno, su normal, sus tres vértices y dos bytes sin uso.
 */
const STL_HEADER = 80, STL_COUNT = 4, STL_TRIANGLE = 50, FLOAT = 4;
/** Decimales de las coordenadas en OBJ: de sobra, en milímetros. */
const DIGITS = 4;

/**
 * Para imprimir. Las impresoras usan la z para arriba.
 * @param {import('./solid.js').Solid} solid
 * @returns {ArrayBuffer}
 */
export function toStl({positions, parts}) {
    const total = parts.reduce((sum, part) => sum + part.length / 3, 0);
    const buffer = new ArrayBuffer(STL_HEADER + STL_COUNT + STL_TRIANGLE * total), view = new DataView(buffer);
    view.setUint32(STL_HEADER, total, true);
    const corner = (v) => [positions[3 * v], 0 - positions[3 * v + 2], positions[3 * v + 1]];
    let at = STL_HEADER + STL_COUNT;
    for (const part of parts) {
        for (let k = 0; k < part.length; k += 3) {
            const [a, b, c] = [corner(part[k]), corner(part[k + 1]), corner(part[k + 2])];
            [normalOf(a, b, c), a, b, c].flat().forEach((v, i) => view.setFloat32(at + i * FLOAT, v, true));
            at += STL_TRIANGLE;
        }
    }
    return buffer;
}

/**
 * Para seguir en otro programa: cada cuerda es un objeto aparte, con normales suaves y la y para arriba.
 * @param {import('./solid.js').Solid} solid
 * @param {string} name — de cada objeto, seguido de su número
 * @returns {string}
 */
export function toObj({positions, normals, parts}, name) {
    const rows = (letter, values) => Array.from({length: values.length / 3}, (_, i) => (
        `${letter} ${Array.from(values.subarray(3 * i, 3 * i + 3), (v) => v.toFixed(DIGITS)).join(' ')}`));
    // Los índices empiezan en 1
    const faces = (part) => Array.from({length: part.length / 3}, (_, i) => (
        `f ${Array.from(part.subarray(3 * i, 3 * i + 3), (v) => `${v + 1}//${v + 1}`).join(' ')}`));
    return [
        ...rows('v', positions), ...rows('vn', normals),
        ...parts.flatMap((part, c) => [`o ${name}-${c + 1}`, ...faces(part)]), '',
    ].join('\n');
}

/**
 * Normal unitaria de un triángulo.
 * @param {number[]} a
 * @param {number[]} b
 * @param {number[]} c
 */
function normalOf(a, b, c) {
    const [ux, uy, uz] = b.map((v, i) => v - a[i]), [vx, vy, vz] = c.map((v, i) => v - a[i]);
    const normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], length = Math.hypot(...normal) || 1;
    return normal.map((v) => v / length);
}
