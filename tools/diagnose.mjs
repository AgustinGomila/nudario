/**
 * diagnose.mjs — Lee un informe de la ventana «Diagnóstico» y repite la falla: `node tools/diagnose.mjs informe.json`.
 *
 * Muestra lo que pasó y, por cada problema, los cuadros que lo rodean. Después repite esos tramos con el código de hoy:
 * si da lo mismo, la falla sigue; si no, algo cambió. Para investigar, `replay` avisa en cada cuadro.
 */
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {REPORT_FORMAT, REPORT_VERSION} from '../src/app/diagnostics.js';
import {Relaxation} from '../src/app/knot-modes.js';
import {measureStrain} from '../src/core/dynamics/strain.js';

/** Cuántos cuadros se muestran de cada tramo. */
const SHOWN_ROWS = 24;
/**
 * Diferencia en el lado más largo, en lados, con la que da lo mismo; y en el mayor de todo el tramo, con la que todavía
 * es la misma historia: el navegador y Node redondean distinto, y al rato se nota.
 */
const SAME = 1e-3, ALIKE = 0.05;
const COLUMNS = Object.freeze([
    'step', 'longest', 'longestAt', 'sharp', 'sharpestAt', 'clearance', 'movement', 'rest', 'shapeStrength',
    'pullStrength', 'vertex',
]);

/**
 * Las filas de un tramo, por nombre.
 * @param {string[]} fields
 * @param {number[][]} rows
 */
export const named = (fields, rows) => rows.map((row) => Object.fromEntries(fields.map((name, k) => [name, row[k]])));

/**
 * Vuelve a simular unos tramos seguidos, desde el estado con que empieza el primero.
 * @param {string[]} fields
 * @param {import('../src/app/diagnostics.js').Segment[]} segments
 * @param {(relaxation: Relaxation, row: Record<string, number>) => void} onFrame — `row`: lo que se había anotado
 * @returns {Relaxation} como termina
 */
export function replay(fields, segments, onFrame) {
    const relaxation = Relaxation.restore(segments[0].start);
    let {setup} = segments[0];
    for (const {rows, changes} of segments) {
        named(fields, rows).forEach((row, k) => {
            const change = changes.find((one) => one.row === k);
            const isTouched = change || !holds(relaxation, row);
            // Con otro hilo, la mano no empieza a contar justo al comienzo del cuadro
            if (isTouched && row.touchedAt > relaxation.steps && row.touchedAt <= row.step) {
                const early = {maxSteps: row.touchedAt - relaxation.steps, deadline: Infinity, now: () => 0, frames: 0};
                relaxation.advance(early, setup.relaxing, setup.rope);
            }
            if (change) {
                ({setup} = change);
                arrange(relaxation, setup);
            }
            pull(relaxation, row);
            // Los informes de antes no lo tienen: cada cuadro valía uno
            const {frames = 1} = row;
            const budget = {maxSteps: row.step - relaxation.steps, deadline: Infinity, now: () => 0, frames};
            relaxation.advance(budget, setup.relaxing, setup.rope);
            onFrame(relaxation, row);
        });
    }
    return relaxation;
}

/**
 * Cambia las opciones como lo hace la sesión.
 * @param {Relaxation} relaxation
 * @param {Object} setup — KnotSession.setup
 */
function arrange(relaxation, setup) {
    const {floor, bounds, pins} = setup;
    relaxation.bounds = bounds ?? Infinity;
    relaxation.floor = floor;
    for (const pin of [...relaxation.pins]) if (!pins.includes(pin)) relaxation.unpin(pin);
    for (const pin of pins) if (!relaxation.pins.has(pin)) relaxation.pin(pin);
    relaxation.wake();
}

/**
 * Si la mano ya está como en ese cuadro.
 * @param {Relaxation} relaxation
 * @param {Record<string, number|null>} row
 */
function holds(relaxation, {vertex, x, y, z}) {
    const {pull: now} = relaxation.applied;
    if (vertex === null || !now) return vertex === null && !now;
    return now.vertex === vertex && [x, y, z].every((v, c) => v === now.target[c]);
}

/**
 * Pone la mano donde estaba en ese cuadro.
 * @param {Relaxation} relaxation
 * @param {Record<string, number|null>} row
 */
function pull(relaxation, row) {
    if (holds(relaxation, row)) return;
    const {vertex, x, y, z} = row;
    if (vertex === null) relaxation.release();
    else relaxation.grab(vertex, [x, y, z]);
}

/**
 * Cuánto se aparta la repetición de lo anotado.
 * @param {string[]} fields
 * @param {import('../src/app/diagnostics.js').Segment[]} segments
 * @returns {{same: boolean, recorded: number, repeated: number}} el lado más largo de todos los cuadros, en cada una
 */
export function compare(fields, segments) {
    let recorded = 0, repeated = 0, same = true;
    replay(fields, segments, ({knot}, row) => {
        const {longest} = measureStrain(knot);
        same &&= Math.abs(longest - row.longest) < SAME;
        recorded = Math.max(recorded, row.longest);
        repeated = Math.max(repeated, longest);
    });
    return {same, recorded, repeated};
}

/** @param {string} path — del informe */
function main(path) {
    const report = JSON.parse(readFileSync(path, 'utf8'));
    if (report.format !== REPORT_FORMAT || report.version !== REPORT_VERSION || !report.segments) {
        throw new Error('No es un informe de diagnóstico de esta versión, o es solo el resumen.');
    }
    const {knot, phase, steps, setup, view, events, captures, segments, fields} = report;
    console.log(`${knot.symbol} (${knot.id}): ${knot.vertices} vértices, ${knot.ropes} cuerdas; ${phase}, `
        + `paso ${steps}`);
    console.log('Opciones de la cuerda:', JSON.stringify(setup));
    console.log('Opciones de la vista:', JSON.stringify(view));
    console.log('\nLo que pasó:');
    for (const {type, step, time, vertex, knot: id} of events) {
        const place = vertex === null ? '' : ` en ${vertex}`;
        console.log(`  paso ${step}, ${(time / 1000).toFixed(1)} s: ${type}${place} (${id})`);
    }
    const byId = new Map(segments.map((segment) => [segment.id, segment]));
    const captured = new Set(captures.flatMap(({segments: ids}) => ids));
    const stories = captures.map(({event, segments: ids}) => [`${event.type}, paso ${event.step}`, ids]);
    const rest = segments.map(({id}) => id).filter((id) => !captured.has(id));
    // Los que quedaron sueltos entre dos capturas no siguen uno al otro: se repite cada uno por separado
    for (const [title, ids] of [...stories, ...rest.map((id) => [`Otro tramo, el ${id}`, [id]])]) {
        const story = ids.map((id) => byId.get(id));
        const rows = named(fields, story.flatMap((segment) => segment.rows));
        if (rows.length === 0) continue;
        console.log(`\n── ${title} ──`);
        const every = Math.max(1, Math.ceil(rows.length / SHOWN_ROWS));
        const shown = rows.filter((_, k) => k % every === 0 || k === rows.length - 1);
        // De los demás alcanza con saber si se repiten
        if (ids.some((id) => captured.has(id))) console.table(shown, COLUMNS);
        const {same, recorded, repeated} = compare(fields, story);
        const isAlike = Math.abs(recorded - repeated) < ALIKE;
        console.log(`Repetido: ${same ? 'da lo mismo' : isAlike ? 'da casi lo mismo' : 'da distinto'}. `
            + `Lado más largo: ${recorded.toFixed(3)} anotado, ${repeated.toFixed(3)} ahora.`);
        if (story.some(({turned}) => turned)) console.log('Ojo: se giró el nudo en el medio, y eso no se repite.');
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    if (!process.argv[2]) throw new Error('Falta el informe: node tools/diagnose.mjs informe.json');
    main(process.argv[2]);
}
