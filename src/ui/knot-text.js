/** knot-text.js — Qué se dice de un nudo: su nombre, y lo que se sabe de uno dibujado. Las frases están en STRINGS. */

import {COMPLETE_CROSSINGS} from '../core/knots/identify.js';
import {STRINGS} from './strings.js';

const TEXT = STRINGS.identity;
/** Con más piezas sueltas no se dice qué es cada una. */
const MOST_LISTED = 3;

/**
 * Nombre y nota de un nudo.
 * @param {NonNullable<ReturnType<typeof import('../core/knots/entries.js').findEntry>>} entry
 * @returns {{name: string, note: string}}
 */
export function knotText(entry) {
    if (entry.changes) return changedText(entry);
    if (entry.identity) {
        const {name} = entry.pattern ? STRINGS.celtic : entry.braid ? STRINGS.braid : STRINGS.drawing;
        return {name, note: identityText(entry.identity)};
    }
    return STRINGS.knots[entry.id] ?? STRINGS.knots[entry.known] ?? STRINGS.unnamed(entry);
}

/**
 * El nombre del nudo o el enlace que quedó, si se sabe, y de cuál salió.
 * @param {import('../core/knots/entries.js').ChangedEntry} entry
 */
function changedText({identity, changes: {from, count, removed}}) {
    const [{components, entries, certain}] = identity, {changed} = STRINGS;
    const note = changed.note(knotText(from).name, count, removed);
    const total = identity.reduce((sum, piece) => sum + piece.components, 0);
    if (total > 1 && identity.every((piece) => piece.certain && piece.entries[0]?.crossings === 0)) {
        return {name: changed.loose, note: `${note} ${changed.circles(total)}`};
    }
    if (identity.length > 1 || !certain) {
        return {name: changed.other(total), note: `${note} ${identityText(identity)}`};
    }
    if (entries[0]?.crossings === 0) return {name: changed.circle, note: `${note} ${TEXT.circle}`};
    if (entries.length !== 1) return {name: changed.other(components), note: `${note} ${identityText(identity)}`};
    return {name: knotText(entries[0]).name, note};
}

/**
 * Qué es un dibujo, pieza por pieza.
 * @param {import('../core/knots/identify.js').Identity[]} pieces
 */
export function identityText(pieces) {
    if (pieces.length > MOST_LISTED) return TEXT.manyPieces(pieces.length);
    return pieces.length === 1 ? pieceText(pieces[0]) : TEXT.pieces(pieces.map(pieceText));
}

/** @param {import('../core/knots/identify.js').Identity} piece */
function pieceText({components, entries, others, unlinked, certain}) {
    const isLink = components > 1;
    if (unlinked) return TEXT.unlinked;
    if (entries.length === 0) return isLink ? TEXT.unknownLink : TEXT.unknownKnot(COMPLETE_CROSSINGS);
    if (entries[0].crossings === 0) return certain ? TEXT.circle : TEXT.likelyCircle;
    const names = [entries, ...others].map((found) => TEXT.names(found.map(nameWithSymbol))).join(TEXT.or);
    if (others.length && !isLink) return TEXT.oneOf(names);
    if (certain) return TEXT.certain(names);
    return isLink ? TEXT.likelyLink(names) : TEXT.likelyKnot(names);
}

/**
 * «Trébol (3₁)». Los que no tienen nombre propio ya se llaman por su símbolo: «Nudo 8₅».
 * @param {import('../core/knots/encyclopedia.js').EncyclopediaEntry} entry
 */
function nameWithSymbol(entry) {
    const {name} = knotText(entry);
    return name.includes(entry.symbol) ? name : `${name} (${entry.symbol})`;
}
