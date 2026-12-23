/** braid-figure.js — Una trenza en SVG, de arriba hacia abajo, con las puntas unidas alrededor de un eje. */

import {subscript} from '../core/knots/digits.js';
import {CssClass} from './page.js';
import {createSvg} from './strand-paths.js';
import {ColorProperty} from './theme.js';

/** Alto de un cruce, y distancia de la última hebra al eje, respecto de la separación entre hebras. */
const CROSSING_HEIGHT = 1.1, TO_AXIS = 0.8;
/** Lo que falta de la hebra de abajo a cada lado del cruce, como fracción de su recorrido. */
const GAP = 0.2;
/** Puntos con que se dibuja media hebra en un cruce, y lugar para el grosor en el borde del dibujo. */
const HALF_STEPS = 8, MARGIN = 0.2;
/** Decimales de las coordenadas. */
const DIGITS = 3;

/**
 * Una trenza: hebras que bajan, y sus cruces en orden, como en closedBraid() (core/knots/generators.js). Con +k, la
 * hebra en el lugar k pasa por encima de la que está a su derecha; con −k, por debajo.
 * @typedef {Object} Braid
 * @property {number} strands
 * @property {readonly number[]} word
 */

/** Los cruces en letras: «σ₁σ₂⁻¹». @param {Braid} braid */
export const braidText = ({word}) => (
    word.map((letter) => `σ${subscript(Math.abs(letter))}${letter < 0 ? '⁻¹' : ''}`).join(''));

/**
 * Por dónde baja cada hebra: su lugar antes de cada cruce, y al final.
 * @param {Braid} braid
 * @returns {number[][]} desde 0, por hebra
 */
export function braidPlaces({strands, word}) {
    return Array.from({length: strands}, (_, first) => {
        const places = [first];
        for (const letter of word) {
            const left = Math.abs(letter) - 1, place = places.at(-1);
            places.push(place === left ? left + 1 : place === left + 1 ? left : place);
        }
        return places;
    });
}

/**
 * De qué cuerda es cada hebra, al cerrar la trenza.
 * @param {Braid} braid
 * @returns {number[]} desde 0
 */
export function braidRopes(braid) {
    const ends = braidPlaces(braid).map((places) => places.at(-1)), ropes = ends.map(() => -1);
    let count = 0;
    for (let first = 0; first < ends.length; first++) {
        if (ropes[first] >= 0) continue;
        for (let strand = first; ropes[strand] < 0; strand = ends[strand]) ropes[strand] = count;
        count++;
    }
    return ropes;
}

/**
 * Reemplaza lo que haya en `svg` por el dibujo.
 * @param {SVGSVGElement} svg
 * @param {Braid} braid
 */
export function drawBraid(svg, braid) {
    const {strands, word} = braid, ropes = braidRopes(braid), axis = strands - 1 + TO_AXIS;
    const height = word.length * CROSSING_HEIGHT;
    const add = (strand, className, d) => {
        const path = createSvg(svg.ownerDocument, 'path', className);
        path.style.stroke = `var(${ColorProperty.STRANDS[ropes[strand] % ColorProperty.STRANDS.length]})`;
        path.setAttribute('d', d);
        return path;
    };
    // Medias vueltas con el mismo centro: por eso no se cruzan
    const closing = ropes.map((_, k) => {
        const radius = axis - k, far = axis + radius, arc = `A${radius} ${radius} 0 0 `;
        return add(k, CssClass.CLOSING, `M${k} 0${arc}1 ${far} 0V${height}${arc}1 ${k} ${height}`);
    });
    const falling = braidPlaces(braid).map((places, k) => add(k, CssClass.STRAND, fallingPath(places, word)));
    svg.setAttribute('viewBox', [
        -MARGIN, -axis - MARGIN, 2 * (axis + MARGIN), height + 2 * (axis + MARGIN)].join(' '));
    svg.replaceChildren(...closing, ...falling);
}

/**
 * El camino de una hebra, cortado donde pasa por debajo.
 * @param {number[]} places — de braidPlaces()
 * @param {readonly number[]} word
 */
function fallingPath(places, word) {
    let d = `M${places[0]} 0`;
    word.forEach((letter, row) => {
        const from = places[row], move = places[row + 1] - from;
        // Con signo +, la de arriba es la que va hacia la derecha
        const isUnder = move !== 0 && move !== Math.sign(letter);
        const at = (u) => [from + move * u * u * (3 - 2 * u), (row + u) * CROSSING_HEIGHT]
            .map((v) => v.toFixed(DIGITS)).join(' ');
        const line = (start, end) => Array.from({length: HALF_STEPS}, (_, k) => (
            `L${at(start + (end - start) * (k + 1) / HALF_STEPS)}`)).join('');
        d += isUnder ? `${line(0, 0.5 - GAP)}M${at(0.5 + GAP)}${line(0.5 + GAP, 1)}` : line(0, 0.5) + line(0.5, 1);
    });
    return d;
}
