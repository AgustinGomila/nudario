/** save-file.js — Baja un archivo armado en la página. */

/** Cuánto se guarda en memoria uno ya bajado. */
const REVOKE_MS = 60_000;

/**
 * @param {Document} document
 * @param {string} name — con su extensión
 * @param {string} type — MIME
 * @param {string|ArrayBuffer} content
 */
export function saveFile(document, name, type, content) {
    const url = URL.createObjectURL(new Blob([content], {type})), link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    // Enseguida sería pronto: el navegador puede preguntar dónde guardarlo
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_MS);
}
