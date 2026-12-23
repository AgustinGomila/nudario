/**
 * language.js — El idioma de la página: cada uno tiene sus propias páginas, las de español en la raíz y las demás en
 * una carpeta con su nombre.
 *
 * La primera vez se usa el del navegador. Elegir otro queda guardado, y manda desde ahí.
 */

/** @enum {string} — como en el atributo `lang` */
export const Language = Object.freeze({ES: 'es', EN: 'en'});

/** La misma clave se lee en las páginas en español antes de dibujarlas, por si hay que pasar a otro idioma. */
export const LANGUAGE_KEY = 'nudario-language';

/** Los enlaces a la misma página en otro idioma: solo ellos llevan `hreflang`. */
const LANGUAGE_LINKS = 'a[hreflang]';

/**
 * El idioma en que está la página.
 * @param {Document} [document] — sin ella, como en las pruebas, español
 * @returns {string} Language
 */
export function pageLanguage(document) {
    const lang = document?.documentElement.lang;
    return Object.values(Language).includes(lang) ? lang : Language.ES;
}

/**
 * Si un enlace lleva a la misma página en otro idioma.
 * @param {Element} link
 */
export const isLanguageLink = (link) => link.matches(LANGUAGE_LINKS);

/**
 * Hace que los enlaces a otros idiomas recuerden la elección y conserven lo que se está viendo.
 * @param {Document} document
 */
export function connectLanguageLinks(document) {
    for (const link of document.querySelectorAll(LANGUAGE_LINKS)) {
        const remember = () => {
            link.hash = document.defaultView.location.hash;
            try {
                localStorage.setItem(LANGUAGE_KEY, link.hreflang);
            } catch { /* sin almacenamiento, vale solo para esta página */
            }
        };
        // El segundo, con el botón del medio, que abre otra pestaña
        for (const type of ['click', 'auxclick']) link.addEventListener(type, remember);
    }
}
