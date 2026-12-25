/** ActiveLayers — Etiquetas sobre el dibujo con lo que está prendido, para apagarlo desde cualquier tema. */

import {CssClass, ElementId, findElement} from './page.js';
import {STRINGS} from './strings.js';

/** Las casillas que cambian lo que se ve, en el orden de los temas. Las paredes no: están desde el comienzo. */
export const LAYERS = Object.freeze([
    ElementId.COLOR_ALONG, ElementId.COLOR_CURVATURE, ElementId.BEADS, ElementId.RIBBON, ElementId.MARBLE,
    ElementId.RIDE, ElementId.ORIENTATION, ElementId.AUTO_ROTATE, ElementId.WAVE, ElementId.PINNING, ElementId.GRAVITY,
    ElementId.COLOR_ARCS, ElementId.SIGNS, ElementId.CHANGE_CROSSINGS, ElementId.MOVES, ElementId.SEIFERT,
    ElementId.FOUR, ElementId.UNTANGLE,
]);

export class ActiveLayers {
    /** @param {Document} document */
    constructor(document) {
        this._layers = LAYERS.map((id) => {
            const input = findElement(document, id), chip = document.createElement('button'), name = STRINGS.layers[id];
            chip.type = 'button';
            chip.className = CssClass.CHIP;
            chip.textContent = name;
            chip.ariaLabel = STRINGS.turnOff(name);
            chip.hidden = true;
            // Como si se tocara la casilla: hace lo mismo que apagarla en su tema
            chip.addEventListener('click', () => input.click());
            return {input, chip};
        });
        findElement(document, ElementId.LAYERS).append(...this._layers.map(({chip}) => chip));
    }

    /** Se llama en cada cuadro: algunas casillas las cambia la app. */
    update() {
        for (const {input, chip} of this._layers) {
            const hidden = !input.checked || input.disabled;
            if (chip.hidden !== hidden) chip.hidden = hidden;
        }
    }
}
