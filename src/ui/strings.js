/**
 * strings.js — Textos que arma el código, en el idioma de la página. Los fijos están en cada página, y lo que se dice
 * de un nudo, en knot-text.js.
 */

import {Language, pageLanguage} from './language.js';
import {ENGLISH} from './strings-en.js';
import {SPANISH} from './strings-es.js';

/** Por Language. Todos tienen lo mismo: lo comprueba tests/language.test.js. */
export const TRANSLATIONS = Object.freeze({[Language.ES]: SPANISH, [Language.EN]: ENGLISH});

export const STRINGS = TRANSLATIONS[pageLanguage(globalThis.document)];
