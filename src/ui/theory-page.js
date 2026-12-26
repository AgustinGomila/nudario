/** TheoryPage — Las figuras y tablas de theory.html, calculadas con el mismo código que la app. */

import {buildKnot, CATALOG, catalogEntry} from '../core/knots/catalog.js';
import {ENCYCLOPEDIA} from '../core/knots/encyclopedia.js';
import {alexanderPolynomial, knotDeterminant} from '../core/topology/alexander.js';
import {alexanderSteps} from '../core/topology/alexander-steps.js';
import {arcPresentation} from '../core/topology/arc-presentation.js';
import {threeColorings} from '../core/topology/coloring.js';
import {linkingNumbers, signedCrossings, simplestView} from '../core/topology/crossings.js';
import {jonesPolynomial} from '../core/topology/jones.js';
import {genusBound} from '../core/topology/seifert-surface.js';
import {drawThumbnail} from '../render/thumbnail.js';
import {AlternationFigure} from './alternation-figure.js';
import {arcPairs, drawArcs} from './arc-figure.js';
import {AutomatonBench} from './automaton-bench.js';
import {BraidBench} from './braid-bench.js';
import {braidText, drawBraid} from './braid-figure.js';
import {CelticBench} from './celtic-bench.js';
import {ChiralityBench} from './chirality-bench.js';
import {ColoringBench} from './coloring-bench.js';
import {createDiagram, DiagramSvg, outlineGap} from './diagram-svg.js';
import {CssClass, findElement, TheoryId} from './page.js';
import {PerkoBench} from './perko-bench.js';
import {jonesText, polynomialText} from './polynomial-text.js';
import {STRINGS} from './strings.js';
import {readTheme, watchTheme} from './theme.js';

/** Desde dónde se muestra el mismo nudo: elegidas para que los cruces no se encimen. */
const VIEWS = Object.freeze([[0.02, -0.06, 1], [0.19, -0.63, 0.75], [0.96, -0.19, 0.2]]);
const VIEWED_KNOT = 'trefoil';
/** Los que se comparan con su imagen en el espejo: dos distintos de ella y dos iguales. */
const MIRRORED_KNOTS = Object.freeze(['trefoil', 'cinquefoil', 'figureEight', 'sixThree']);
/** De los que se muestra la presentación de arcos: dos alternantes y uno que no. */
const ARC_KNOTS = Object.freeze(['3₁', '4₁', '8₁₉']);
/** Trenzas que se cierran en un nudo o un enlace conocido. */
export const BRAIDS = Object.freeze([
    {symbol: '3₁', strands: 2, word: [1, 1, 1]},
    {symbol: '4₁', strands: 3, word: [1, -2, 1, -2]},
    {symbol: '6³₂', strands: 3, word: [1, -2, 1, -2, 1, -2]},
]);
/** Para la tabla de la carga que se sostiene rodeando un poste: vueltas y fricciones. */
const POST_TURNS = Object.freeze([0.5, 1, 2, 3]), POST_FRICTIONS = Object.freeze([0.2, 0.3, 0.5]);
/** Píxeles de lado de cada miniatura: el doble de lo que mide en la página. */
const THUMBNAIL_SIZE = 72;

export class TheoryPage {
    /** @param {Document} document */
    constructor(document) {
        this._document = document;
        /** Miniaturas de la tabla, para rehacerlas al cambiar el tema. */
        this._thumbnails = [];
    }

    start() {
        this._showViews();
        this._perko = new PerkoBench(this._document);
        this._coloring = new ColoringBench(this._document);
        this._showLinking();
        new AutomatonBench(this._document);
        this._showJones();
        this._chirality = new ChiralityBench(this._document);
        this._alternation = new AlternationFigure(this._document);
        this._showArcs();
        this._showBraids();
        new BraidBench(this._document);
        this._showCapstan();
        new CelticBench(this._document);
        this._showCatalog();
        this._paintThumbnails();
        watchTheme(this._document, () => this._paintThumbnails());
    }

    _showViews() {
        const knot = buildKnot(catalogEntry(VIEWED_KNOT)), gap = outlineGap(knot);
        findElement(this._document, TheoryId.VIEWS).append(...VIEWS.map((direction) => {
            const steps = alexanderSteps(knot, gap, direction), text = STRINGS.theory.view(steps.crossings.length);
            const figure = this._document.createElement('figure'), caption = this._document.createElement('figcaption');
            const svg = createDiagram(this._document, text);
            new DiagramSvg(svg).draw(knot, steps);
            caption.textContent = text;
            figure.append(svg, caption);
            return figure;
        }));
    }

    _showArcs() {
        findElement(this._document, TheoryId.ARCS).append(...ARC_KNOTS.map((symbol) => {
            const arcs = arcPresentation(buildKnot(ENCYCLOPEDIA.find((entry) => entry.symbol === symbol)));
            const figure = this._document.createElement('figure'), caption = this._document.createElement('figcaption');
            const svg = createDiagram(this._document, '');
            svg.setAttribute('class', CssClass.ARC_GRID);
            drawArcs(svg, arcs);
            caption.textContent = STRINGS.theory.arcs(symbol, STRINGS.arcs.count(arcs), arcPairs(arcs));
            figure.append(svg, caption);
            return figure;
        }));
    }

    _showBraids() {
        findElement(this._document, TheoryId.BRAIDS).append(...BRAIDS.map((braid) => {
            const figure = this._document.createElement('figure'), caption = this._document.createElement('figcaption');
            const text = STRINGS.theory.braid(braid.symbol, braidText(braid), braid.strands);
            const svg = createDiagram(this._document, text);
            svg.setAttribute('class', CssClass.BRAID);
            drawBraid(svg, braid);
            caption.textContent = text;
            figure.append(svg, caption);
            return figure;
        }));
    }

    /** Cuántas veces la fuerza de la mano: e^μθ. */
    _showCapstan() {
        const {capstanColumn, capstanRow, times} = STRINGS.theory;
        this._fill(TheoryId.CAPSTAN, [capstanColumn, ...POST_FRICTIONS.map((friction) => `μ = ${times(friction)}`)],
            POST_TURNS.map((turns) => [
                [this._document.createTextNode(capstanRow(turns))],
                ...POST_FRICTIONS.map((friction) => times(Math.exp(friction * 2 * Math.PI * turns))),
            ]));
    }

    _showLinking() {
        const rows = CATALOG.map((entry) => ({entry, knot: buildKnot(entry)}))
            .filter(({knot}) => knot.components.length > 1)
            .map(({entry, knot}) => {
                const {crossings} = simplestView(knot), count = knot.components.length;
                const between = signedCrossings(crossings, count).crossings.length;
                return [this._name(entry, knot), String(between), STRINGS.linking(linkingNumbers(crossings, count))];
            });
        this._fill(TheoryId.LINKING, STRINGS.theory.linkingColumns, rows);
    }

    _showJones() {
        const textOf = (knot) => jonesText(jonesPolynomial(knot, simplestView(knot).crossings));
        this._fill(TheoryId.JONES, STRINGS.theory.jonesColumns, MIRRORED_KNOTS.map((id) => {
            const entry = catalogEntry(id), knot = buildKnot(entry);
            return [this._name(entry, knot), textOf(knot), textOf(knot.mirrored())];
        }));
    }

    _showCatalog() {
        const listed = CATALOG.filter(({symbol}) => symbol);
        this._fill(TheoryId.CATALOG, STRINGS.theory.catalogColumns, listed.map((entry) => {
            const knot = buildKnot(entry), polynomial = alexanderPolynomial(knot);
            const colorings = threeColorings(knot, simplestView(knot).crossings).length;
            return [
                this._name(entry, knot), entry.symbol, polynomialText(polynomial), String(knotDeterminant(polynomial)),
                STRINGS.colorings(colorings), String(genusBound(polynomial, knot.components.length)),
            ];
        }));
    }

    /**
     * El nombre de un nudo con su miniatura.
     * @param {import('../core/knots/catalog.js').CatalogEntry} entry
     * @param {import('../core/knots/knot.js').Knot} knot
     * @returns {Node[]}
     */
    _name(entry, knot) {
        const canvas = this._document.createElement('canvas');
        canvas.width = canvas.height = THUMBNAIL_SIZE;
        this._thumbnails.push({canvas, knot});
        return [canvas, this._document.createTextNode(STRINGS.knots[entry.id].name)];
    }

    _paintThumbnails() {
        const {strandsCss} = readTheme(this._document);
        for (const {canvas, knot} of this._thumbnails) drawThumbnail(canvas, knot, strandsCss);
        this._chirality.paint(strandsCss);
        this._alternation.paint(strandsCss);
        this._perko.paint(strandsCss);
    }

    /**
     * Arma una tabla; la primera celda de cada fila es su título.
     * @param {string} id — TheoryId
     * @param {readonly string[]} columns
     * @param {[Node[], ...string[]][]} rows
     */
    _fill(id, columns, rows) {
        const table = findElement(this._document, id), head = table.createTHead().insertRow();
        const body = table.createTBody();
        for (const column of columns) head.append(this._header(column, 'col'));
        for (const [title, ...cells] of rows) {
            const row = body.insertRow();
            row.append(this._header(title, 'row'));
            for (const cell of cells) row.insertCell().append(cell);
        }
    }

    /**
     * @param {string|Node[]} content
     * @param {'col'|'row'} scope — de qué es título
     */
    _header(content, scope) {
        const cell = this._document.createElement('th');
        cell.scope = scope;
        cell.append(...[content].flat());
        return cell;
    }
}
