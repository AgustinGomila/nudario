/** La ventana de diagnóstico: medidas, problemas detectados, y un informe con lo que hace falta para repetirlos. */
export default async (p) => {
    const {session, view, diagnostics} = p.app, saved = [];
    const createUrl = URL.createObjectURL;
    URL.createObjectURL = (blob) => {
        saved.push(blob);
        return 'data:,';
    };
    const events = () => [...document.querySelectorAll('#diagnostics-events li')];
    p.load('sum-3-1-7-6e');
    p.expect(!p.$('diagnostics').checkVisibility(), 'empieza cerrada');
    p.change('wave', true);
    p.choose('rope-shape', 'ribbon');
    p.frames(150);
    const from = [...session.knot.positions.slice(0, 3)];
    for (let k = 0; k < 40; k++) {
        session.grab(0, from.map((v, c) => v + k * [0.5, 0.3, -0.2][c]));
        p.frames(1);
    }
    session.release();
    p.frames(5);

    p.$('help').showPopover();
    p.expect(p.$('diagnostics-on').checkVisibility(), 'se prende desde la ayuda');
    const help = p.$('help').getBoundingClientRect();
    p.expect(help.bottom <= innerHeight, 'la ayuda entra en la pantalla');
    p.change('diagnostics-on', true);
    p.$('help').hidePopover();
    p.frames(2);
    p.expect(p.$('diagnostics-body').checkVisibility(), 'se abre');
    p.expect(document.querySelectorAll('#diagnostics-values dd').length === 9
        && [...document.querySelectorAll('#diagnostics-values dd')].every((e) => /^\d/.test(e.textContent)),
        'muestra las medidas');
    p.expect(events().some((e) => e.textContent.endsWith('Se soltó (vértice 0)')), 'lo que pasó antes de abrirla');
    p.expect(events().every((e) => !e.classList.contains('is-problem')), 'sin problemas');

    p.$('diagnostics-download').click();
    const report = JSON.parse(await saved[0].text());
    p.expect(report.knot.id === 'sum-3-1-7-6e' && report.view.shape === 'ribbon'
        && report.browser.canvas[0] > 0, 'el informe');
    p.expect(report.segments.length > 1 && report.segments[0].start.positions.length === 3 * report.knot.vertices
        && report.segments.at(-1).rows[0].length === report.fields.length, 'con sus tramos');

    session.knot.positions[30] += 40;
    p.frames(20);
    p.expect(events().some((e) => e.classList.contains('is-problem')), 'marca el problema');
    p.expect(diagnostics.report({}).captures.length > 0, 'y lo guarda');
    p.$('diagnostics-close').click();
    p.expect(!view.diagnostics && !p.$('diagnostics').checkVisibility(), 'se cierra');
    p.change('diagnostics-on', true);
    p.load('sum-3-1-7-6e');
    p.frames(60);
    p.$('help').showPopover();
    p.$('help').scrollTop = p.$('help').scrollHeight;
    URL.createObjectURL = createUrl;
    return {};
};
