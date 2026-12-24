/** El juego: una partida contra la máquina y otra entre dos personas, el teclado, el celular y el final en 3D. */
export default async (p) => {
    document.querySelector('.topbar a[href="game.html"]').click();
    const $ = (id) => p.openFrame?.contentDocument?.getElementById(`game-${id}`);
    await p.until(() => $('status')?.textContent, 'carga');
    p.expect(location.hash === '#game' && $('error').hidden, 'se abre en la ventana');
    const doc = p.openFrame.contentDocument;
    p.openFrame.contentWindow.Math.random = () => 0;   // la máquina juega siempre igual
    const choose = (group, value) => doc.querySelector(`input[name="game-${group}"][value="${value}"]`).click();
    const crossings = () => [...doc.querySelectorAll('#game-board .switch')];
    const opened = () => crossings().filter((c) => c.classList.contains('is-open'));
    const tap = (crossing) => crossing.dispatchEvent(new MouseEvent('click', {bubbles: true}));
    const finished = () => $('status').dataset.winner !== '';
    const fits = (where) => p.expect(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth,
        `no se desborda: ${where}`);
    const output = {samples: doc.querySelectorAll('.sample').length, table: $('favorites').textContent};

    // Contra la máquina
    choose('board', '7-4');
    p.expect(opened().length === 7 && $('play').disabled && $('undo').disabled, 'empieza sin decidir');
    $('hint').click();
    output.advantage = $('hint-text').textContent;
    tap(opened()[0]);
    const first = crossings()[0].getAttribute('aria-label');
    tap(crossings()[0]);
    p.expect(first !== crossings()[0].getAttribute('aria-label'), 'tocarlo de nuevo lo da vuelta');
    $('play').click();
    tap(opened()[0]);
    p.expect($('play').disabled, 'mientras juega la máquina no se puede jugar');
    await p.until(() => opened().length === 5, 'la máquina responde');
    $('undo').click();
    p.expect(opened().length === 7, 'deshacer vuelve a la jugada propia');
    while (!finished()) {
        tap(opened()[0]);
        $('play').click();
        const remaining = opened().length;
        await p.until(() => finished() || opened().length < remaining, 'la máquina juega');
    }

    // Entre dos personas, con el teclado: el trébol, alternando
    choose('rival', 'person');
    choose('board', '3-1');
    p.expect($('role').disabled && $('level').disabled, 'no hay papel ni nivel');
    const enter = (crossing) => crossing.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    for (const k of [0, 1, 2]) {
        enter(crossings()[k]);
        if (k === 1) enter(crossings()[k]);
        $('play').click();
    }
    p.expect(finished(), 'termina');
    output.trefoil = [$('status').textContent, $('detail').textContent];
    fits('en la ventana');
    p.openFrame.style.width = '360px';
    fits('en el celular');
    p.openFrame.style.width = '';

    // El final, en la app
    const {hash} = $('final-link');
    p.expect(!$('final').hidden && hash.startsWith('#drawing-'), 'hay enlace al nudo');
    $('final-link').click();
    p.expect(!p.app.overlay.isOpen && location.hash === hash, 'se ve en 3D');
    p.frames(60);
    return output;
};
