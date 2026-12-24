/**
 * TwistCharts — Cuánto se enrosca la cuerda y cuánto se tuerce la cinta. Lo que pierde una lo gana la otra.
 *
 * Como la suma no cambia, los dos gráficos abarcan lo mismo y quedan en espejo. Si cambia, es otra cinta: se dieron
 * otros medios giros, o la cuerda se atravesó. Ahí empiezan de nuevo.
 */

import {ShapeCharts} from './shape-charts.js';
import {STRINGS} from './strings.js';

/** @enum {string} — las medidas, con el nombre que tienen en TwistSample */
export const TwistMeasure = Object.freeze({WRITHE: 'writhe', TWIST: 'twist'});

/** @typedef {import('../core/geometry/writhe.js').TwistSplit & {step: number, ropes: number}} TwistSample */

export class TwistCharts extends ShapeCharts {
    /** @param {HTMLElement} container — donde van los gráficos */
    constructor(container) {
        const root = container.ownerDocument.createElement('div');
        super(root, Object.values(TwistMeasure));
        this._sum = container.ownerDocument.createElement('p');
        root.append(this._sum);
        root.hidden = true;
        container.append(root);
    }

    /** Sin cinta no hay nada que mostrar. */
    clear() {
        this.restart(null);
        this._container.hidden = true;
    }

    /** @param {TwistSample} sample */
    add(sample) {
        if (this._history.samples.at(-1)?.sum !== sample.sum) this.restart(null);
        super.add(sample);
        this._container.hidden = false;
        const text = STRINGS.shape.sum(sample.sum, sample.ropes > 1);
        if (this._sum.textContent !== text) this._sum.textContent = text;
    }

    /**
     * De lo menos a lo más que dio, con lugar de sobra a los dos lados si cambió poco.
     * @param {string} measure — TwistMeasure
     */
    _rangeOf(measure) {
        const values = this._history.samples.map((sample) => sample[measure]);
        return this._widened(Math.min(...values), Math.max(...values));
    }

    /** @param {string} measure — TwistMeasure */
    _noteOf(measure) {
        const text = STRINGS.shape;
        return text.note(text.amounts[measure](this._history.samples[0][measure]), '').trim();
    }
}
