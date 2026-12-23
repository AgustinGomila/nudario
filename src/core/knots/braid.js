/**
 * braid.js — Trenzas: hebras que bajan y se cruzan, y el nudo o el enlace que queda al unir sus puntas.
 *
 * Toda la trenza entra en su id («trenza-…»): las hebras, y una letra por cruce, como se suelen escribir. La «a» es σ₁,
 * la «b» es σ₂, y una mayúscula es el mismo cruce por debajo: «trenza-3-aBaB» es el ocho.
 */

import {closedBraid} from './generators.js';

/**
 * En la figura las hebras bajan, y se cierran por la derecha. Con +k, la hebra en el lugar k pasa por encima de la que
 * está a su derecha; con −k, por debajo.
 * @typedef {Object} Braid
 * @property {number} strands
 * @property {readonly number[]} word — sus cruces, de arriba hacia abajo
 */

/** Hebras posibles, y la mayor cantidad de cruces: con esos, todos los nudos que salen están en el catálogo. */
export const STRAND_LIMITS = Object.freeze([2, 5]), MAX_LETTERS = 10;

const FORMAT = /^trenza-(\d)-([a-z]+)$/i;
/** Código de la letra de σ₁. */
const FIRST_LETTER = 'a'.charCodeAt(0);

/** @param {Braid} braid — con algún cruce */
export const braidId = ({strands, word}) => `trenza-${strands}-${word.map((letter) => {
    const name = String.fromCharCode(FIRST_LETTER + Math.abs(letter) - 1);
    return letter > 0 ? name : name.toUpperCase();
}).join('')}`;

/**
 * @param {string} id
 * @returns {Braid|null} null si no es de una trenza, o está mal escrito
 */
export function readBraid(id) {
    const [, count, letters] = FORMAT.exec(id) ?? [], strands = Number(count);
    if (!letters || letters.length > MAX_LETTERS) return null;
    const word = [...letters].map((letter) => {
        const lower = letter.toLowerCase();
        return (lower.charCodeAt(0) - FIRST_LETTER + 1) * (letter === lower ? 1 : -1);
    });
    const [least, most] = STRAND_LIMITS;
    const fits = strands >= least && strands <= most && word.every((letter) => Math.abs(letter) < strands);
    // Escrita de una sola manera: si no, el mismo nudo tendría dos direcciones
    return fits && braidId({strands, word}) === id ? {strands, word} : null;
}

/**
 * La misma, con otra cantidad de hebras: se van los cruces que ya no tienen lugar.
 * @param {Braid} braid
 * @param {number} strands
 * @returns {Braid}
 */
export const withStrands = ({word}, strands) => ({
    strands, word: word.filter((letter) => Math.abs(letter) < strands),
});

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
 * Las cuerdas que quedan al cerrar la trenza.
 * @param {Braid} braid
 * @returns {number[][]} por cuerda, sus hebras, desde 0 y en el orden en que se las recorre
 */
export function braidCycles(braid) {
    const ends = braidPlaces(braid).map((places) => places.at(-1)), cycles = [], seen = new Set();
    for (let first = 0; first < ends.length; first++) {
        if (seen.has(first)) continue;
        const cycle = [];
        for (let strand = first; !seen.has(strand); strand = ends[strand]) {
            seen.add(strand);
            cycle.push(strand);
        }
        cycles.push(cycle);
    }
    return cycles;
}

/**
 * De qué cuerda es cada hebra, al cerrar la trenza.
 * @param {Braid} braid
 * @returns {number[]} desde 0
 */
export function braidRopes(braid) {
    const cycles = braidCycles(braid);
    return Array.from({length: braid.strands}, (_, strand) => cycles.findIndex((cycle) => cycle.includes(strand)));
}

/**
 * Los cruces de la trenza cerrada, como los da `findCrossings` en un nudo.
 * @param {Braid} braid
 * @returns {import('../topology/crossings.js').Crossing[]}
 */
export function braidTopology(braid) {
    const {word} = braid, places = braidPlaces(braid), cycles = braidCycles(braid), ropes = braidRopes(braid);
    return word.map((letter, row) => {
        const left = Math.abs(letter) - 1, strandAt = (place) => places.findIndex((all) => all[row] === place);
        const [over, under] = (letter > 0 ? [left, left + 1] : [left + 1, left]).map(strandAt);
        const at = (strand) => cycles[ropes[strand]].indexOf(strand) * word.length + row;
        return {
            over: at(over), under: at(under), overComponent: ropes[over], underComponent: ropes[under],
            sign: letter > 0 ? -1 : 1,
        };
    });
}

/**
 * Sus curvas en el espacio. De frente se ven como la figura: el eje queda a la derecha de las hebras, y la primera es
 * la de más afuera. En closedBraid() la primera es la de adentro: por eso los cruces se cuentan desde el otro lado.
 * @param {Braid} braid — con algún cruce
 * @returns {import('../geometry/curves.js').Point[][]} en el orden de braidCycles()
 */
export function braidCurves(braid) {
    const {strands, word} = braid;
    const curves = closedBraid(strands, word.map((letter) => Math.sign(-letter) * (strands - Math.abs(letter))));
    // Vienen desde la hebra de más adentro
    const order = braidCycles(braid).map((cycle, rope) => ({rope, inner: Math.max(...cycle)}))
        .sort((a, b) => b.inner - a.inner);
    const sorted = [];
    order.forEach(({rope}, k) => {
        sorted[rope] = curves[k];
    });
    return sorted;
}
