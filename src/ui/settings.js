/**
 * settings.js — Las opciones elegidas en el panel, que se conservan de una sesión a otra en el navegador.
 *
 * Se guarda cada una recién cuando se la cambia: lo que prende un recorrido no reemplaza lo elegido, y las que nunca se
 * tocaron siguen a los valores iniciales de la app aunque cambien en otra versión.
 */

import {Repulsion} from '../core/dynamics/relaxer.js';
import {AXES} from '../render/projection-room.js';
import {RibbonPlane} from '../render/ribbon-mesh.js';
import {RopeShape} from '../render/rope-shape.js';
import {LiveFold} from './live-panel.js';
import {CrossingAction, DEFAULT_VIEW, RopeColoring} from './view-options.js';

export const SETTINGS_KEY = 'nudario-settings';

/**
 * Las de la vista y la repulsión. No están el giro en 4D ni desatar: son de un nudo, y al cargar otro se apagan.
 * @typedef {import('./view-options.js').ViewOptions & {repulsion: string}} Settings
 */

/** @type {Readonly<Settings>} */
export const DEFAULT_SETTINGS = Object.freeze({...DEFAULT_VIEW, repulsion: Repulsion.NEAR});

/** Las que son una entre varias. */
const CHOICES = Object.freeze({
    rotationAxis: AXES, repulsion: Object.values(Repulsion), ribbonPlane: Object.values(RibbonPlane),
    liveFold: Object.values(LiveFold), diagnosticsFold: Object.values(LiveFold),
    crossingAction: Object.values(CrossingAction), shape: Object.values(RopeShape),
    coloring: Object.values(RopeColoring),
});

/** Lo guardado y, en lo que falta o no sirve, los valores iniciales. @returns {Settings} */
export function savedSettings() {
    const saved = Object.entries(readSaved()).filter(([name, value]) => isValid(name, value));
    return {...DEFAULT_SETTINGS, ...Object.fromEntries(saved)};
}

/**
 * Guarda una opción sin tocar las demás, que pueden haber cambiado en otra pestaña.
 * @param {keyof Settings} name
 * @param {number|boolean|string} value
 */
export function rememberSetting(name, value) {
    try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify({...readSaved(), [name]: value}));
    } catch { /* sin almacenamiento, dura hasta cerrar la página */
    }
}

/** @returns {Record<string, unknown>} vacío si no hay nada, o no se entiende */
function readSaved() {
    try {
        const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY));
        return typeof saved === 'object' && saved !== null ? saved : {};
    } catch {
        return {};
    }
}

/**
 * Los límites de cada número los pone su control: ver ControlPanel.
 * @param {string} name
 * @param {unknown} value
 */
function isValid(name, value) {
    if (!Object.hasOwn(DEFAULT_SETTINGS, name)) return false;
    if (Object.hasOwn(CHOICES, name)) return CHOICES[name].includes(value);
    return typeof value === typeof DEFAULT_SETTINGS[name];
}
