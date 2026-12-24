/** ExportDialog — La ventana para llevar el nudo a un archivo: elige el tamaño y dice qué medidas va a tener. */

import {toObj, toStl} from '../render/solid-files.js';
import {THICKNESS} from '../render/ribbon-mesh.js';
import {buildSolid, strandGap} from '../render/solid.js';
import {ElementId, findElement} from './page.js';
import {STRINGS} from './strings.js';

/** Milímetros del lado más largo, al abrirla por primera vez. */
const DEFAULT_SIZE = 80;
/** Cuánto se guarda en memoria un archivo ya bajado. */
const REVOKE_MS = 60_000;
const MIME = Object.freeze({STL: 'model/stl', OBJ: 'model/obj'});

export class ExportDialog {
    /** @param {Document} document */
    constructor(document) {
        this._document = document;
        this._dialog = findElement(document, ElementId.EXPORT);
        this._size = findElement(document, ElementId.EXPORT_SIZE);
        this._size.value = String(DEFAULT_SIZE);
        this._size.addEventListener('input', () => this._describe());
        findElement(document, ElementId.EXPORT_CLOSE).addEventListener('click', () => this._dialog.close());
        findElement(document, ElementId.EXPORT_STL).addEventListener('click', () => this._save('stl', MIME.STL, toStl));
        findElement(document, ElementId.EXPORT_OBJ).addEventListener('click', () => (
            this._save('obj', MIME.OBJ, (solid) => toObj(solid, this._name))));
    }

    /**
     * Abre la ventana con el nudo tal como está. Trabaja sobre una copia: el de la escena sigue moviéndose.
     * @param {import('../core/knots/knot.js').Knot} knot
     * @param {number} radius — de la cuerda, en lados
     * @param {string} name — para el archivo
     * @param {import('../render/ribbon-mesh.js').Ribbon|null} [ribbon] — una cinta en lugar de la cuerda
     */
    open(knot, radius, name, ribbon = null) {
        this._knot = knot.clone();
        this._radius = ribbon ? ribbon.width / 2 : radius;
        this._ribbon = ribbon;
        this._name = fileName(name);
        this._gap = strandGap(this._knot, this._radius);
        /** Milímetros por unidad del nudo, si el lado más largo midiera uno. */
        this._unitScale = buildSolid(this._knot, this._radius, 1, ribbon).scale;
        this._describe();
        this._dialog.showModal();
    }

    _describe() {
        const size = this._size.valueAsNumber, scale = size * this._unitScale;
        findElement(this._document, ElementId.EXPORT_INFO).textContent = STRINGS.export.sizes({
            size, thickness: 2 * this._radius * scale * (this._ribbon ? THICKNESS : 1), gap: this._gap * scale,
            width: this._ribbon ? this._ribbon.width * scale : 0,
        });
    }

    /**
     * Baja el archivo.
     * @param {string} extension
     * @param {string} type — MIME
     * @param {(solid: import('../render/solid.js').Solid) => string|ArrayBuffer} write
     */
    _save(extension, type, write) {
        const solid = buildSolid(this._knot, this._radius, this._size.valueAsNumber, this._ribbon);
        const url = URL.createObjectURL(new Blob([write(solid)], {type})), link = this._document.createElement('a');
        link.href = url;
        link.download = `${this._name}.${extension}`;
        link.click();
        // Enseguida sería pronto: el navegador puede preguntar dónde guardarlo
        setTimeout(() => URL.revokeObjectURL(url), REVOKE_MS);
    }
}

/**
 * Un nombre que sirve en cualquier sistema: «Tórico (3, 4)» → «torico-3-4».
 * @param {string} name
 */
export function fileName(name) {
    // Los índices de «7²₄» van separados antes de pasar a cifras comunes: si no, quedaría 724
    return name.replace(/[₀-₉]+|[⁰¹²³⁴-⁹]+/g, '-$&').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
        .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
