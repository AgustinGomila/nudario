/** Abrir cruces desde las paredes: unir las hebras a un lado o al otro, los colores, y que un recorrido no lo use. */
export default async (p) => {
    const {session, view} = p.app;
    const buttons = () => [...document.querySelectorAll('.crossing-button')].filter((e) => e.checkVisibility());
    const option = (value) => document.querySelector(`input[name="crossing-action"][value="${value}"]`);
    const simplest = () => {
        const {axis} = p.app.room.walls.reduce((a, b) => (
            a.diagram.crossings.length <= b.diagram.crossings.length ? a : b));
        return buttons().filter((e) => e.ariaLabel.endsWith(` ${'xyz'[axis]}`));
    };
    const join = () => {
        for (const button of simplest()) if (!session.changing) button.click();
        p.expect(session.changing, 'las hebras se acercan');
        p.frames(60);
    };
    p.$('topic-diagrams-tab').click();
    p.load('trefoil');
    p.frames(200);
    p.expect(!option('left').checkVisibility(), 'sin la opción prendida no se elige');
    p.change('change-crossings', true);
    p.frames(2);
    p.expect(option('pass').checked && simplest()[0].ariaLabel.startsWith('Cambiar'), 'empieza en cambiar');

    const heights = ['pass', 'left', 'right'].map((value) => option(value).nextElementSibling.offsetHeight);
    p.expect(heights[0] > 0 && new Set(heights).size === 1, `los tres del mismo alto: ${heights}`);

    // La izquierda es la que se ve: en un cruce +, para ahí va la hebra de abajo
    const {room, camera} = p.app;
    for (const wall of room.walls) {
        const side = (at) => {
            const [a, b] = [Math.floor(at), Math.floor(at) + 0.999].map((place) => (
                camera.project(room.wallPoint(wall, session.knot, place))));
            return [(b.x - a.x) * camera.aspect, b.y - a.y];
        };
        for (const {over, under, sign} of wall.diagram.crossings) {
            const [[ux, uy], [vx, vy]] = [side(over), side(under)];
            p.expect(Math.sign(ux * vy - uy * vx) === sign, `la izquierda, en la pared ${wall.axis}`);
        }
    }

    const found = [];
    for (const side of ['left', 'right']) {
        p.load('trefoil');
        p.frames(200);
        option(side).click();
        p.frames(2);
        p.expect(view.crossingAction === side && simplest()[0].ariaLabel.startsWith('Unir'), simplest()[0].ariaLabel);
        join();
        const ropes = session.knot.components.length;
        found.push(p.$('knot-name').textContent);
        p.expect(session.ropes.length === ropes && session.entry.changes.joined === 1, 'una cuenta por cuerda');
        p.expect(p.$('knot-note').textContent.includes('hebras unidas en 1 cruce'), p.$('knot-note').textContent);
        p.expect(ropes === 1 || p.$('ropes').checkVisibility(), 'un botón por cuerda');
        p.frames(100);
        p.expect(session.measure().intact, 'sigue siendo el mismo al acomodarse');
    }
    p.expect(new Set(found).size === 2 && found.includes('Círculo'), found.join());

    // El desafío cuenta cambios: empieza en cambiar, y al terminar vuelve lo elegido
    p.$('topic-knots-tab').click();
    p.$('unknotting-open').click();
    p.frames(200);
    p.expect(view.crossingAction === 'pass' && option('pass').checked, 'el desafío cambia cruces');
    option('left').click();
    p.frames(2);
    join();
    p.expect(p.$('unknotting-text').textContent.startsWith('Uniste'), p.$('unknotting-text').textContent);
    p.$('unknotting-close').click();
    p.$('topic-diagrams-tab').click();
    option('right').click();
    p.expect(JSON.parse(localStorage.getItem('nudario-settings')).crossingAction === 'right', 'queda guardado');
    p.load('trefoil');
    p.change('change-crossings', true);
    p.frames(200);
    option('right').scrollIntoView({block: 'center'});
    return {};
};
