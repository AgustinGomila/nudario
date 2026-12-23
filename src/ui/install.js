/**
 * install.js — Nudario como app del celular: se instala desde el navegador y anda sin conexión (ver sw.js).
 */

import {ElementId, findElement} from './page.js';

const SERVICE_WORKER = new URL('../../sw.js', import.meta.url);
/** Solo en la página publicada: al desarrollar, lo que se ve tiene que ser siempre lo del disco. */
const PUBLISHED_PROTOCOL = 'https:';

/**
 * Guarda la app para abrirla sin conexión.
 * @param {Window} window
 */
export function keepOffline({navigator, location}) {
    if (location.protocol !== PUBLISHED_PROTOCOL || !navigator.serviceWorker) return;
    // Sin permiso para guardar, como en una ventana privada, la app anda igual
    navigator.serviceWorker.register(SERVICE_WORKER).catch((error) => console.warn(error));
}

/**
 * Muestra en la ayuda cómo instalarla, si se puede: con un botón, o en iPhone y iPad, que no lo permiten, explicándolo.
 * @param {Document} document
 */
export function offerInstall(document) {
    const window = document.defaultView;
    const section = findElement(document, ElementId.INSTALL);
    const button = findElement(document, ElementId.INSTALL_BUTTON);
    let offer = null;
    window.addEventListener('beforeinstallprompt', (event) => {
        offer = event;
        section.hidden = button.hidden = false;
    });
    button.addEventListener('click', () => {
        // Cada ofrecimiento sirve una vez: si se lo rechaza, el navegador manda otro cuando quiera
        offer?.prompt();
        offer = null;
        section.hidden = true;
    });
    window.addEventListener('appinstalled', () => {
        section.hidden = true;
    });
    // Solo existe en iPhone y iPad: false en el navegador, true en la app ya instalada
    if (window.navigator.standalone === false) {
        section.hidden = findElement(document, ElementId.INSTALL_IOS).hidden = false;
    }
}
