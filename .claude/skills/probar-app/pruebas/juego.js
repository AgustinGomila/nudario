/** El juego: una partida contra la máquina y otra entre dos personas, el teclado, el celular y el final en 3D. */
export default async (p) => {
    document.querySelector('.topbar a[href="juego.html"]').click();
    const $ = (id) => p.marcoAbierto?.contentDocument?.getElementById(`game-${id}`);
    await p.hasta(() => $('status')?.textContent, 'carga');
    p.exigir(location.hash === '#juego' && $('error').hidden, 'se abre en la ventana');
    const doc = p.marcoAbierto.contentDocument;
    p.marcoAbierto.contentWindow.Math.random = () => 0;   // la máquina juega siempre igual
    const elegir = (grupo, valor) => doc.querySelector(`input[name="game-${grupo}"][value="${valor}"]`).click();
    const cruces = () => [...doc.querySelectorAll('#game-board .switch')];
    const abiertos = () => cruces().filter((c) => c.classList.contains('is-open'));
    const tocar = (cruce) => cruce.dispatchEvent(new MouseEvent('click', {bubbles: true}));
    const terminada = () => $('status').dataset.winner !== '';
    const entra = (donde) => p.exigir(doc.documentElement.scrollWidth <= doc.documentElement.clientWidth,
        `no se desborda: ${donde}`);
    const salida = {muestras: doc.querySelectorAll('.sample').length, tabla: $('favorites').textContent};

    // Contra la máquina
    elegir('board', '7-4');
    p.exigir(abiertos().length === 7 && $('play').disabled && $('undo').disabled, 'empieza sin decidir');
    $('hint').click();
    salida.ventaja = $('hint-text').textContent;
    tocar(abiertos()[0]);
    const primera = cruces()[0].getAttribute('aria-label');
    tocar(cruces()[0]);
    p.exigir(primera !== cruces()[0].getAttribute('aria-label'), 'tocarlo de nuevo lo da vuelta');
    $('play').click();
    tocar(abiertos()[0]);
    p.exigir($('play').disabled, 'mientras juega la máquina no se puede jugar');
    await p.hasta(() => abiertos().length === 5, 'la máquina responde');
    $('undo').click();
    p.exigir(abiertos().length === 7, 'deshacer vuelve a la jugada propia');
    while (!terminada()) {
        tocar(abiertos()[0]);
        $('play').click();
        const quedan = abiertos().length;
        await p.hasta(() => terminada() || abiertos().length < quedan, 'la máquina juega');
    }

    // Entre dos personas, con el teclado: el trébol, alternando
    elegir('rival', 'person');
    elegir('board', '3-1');
    p.exigir($('role').disabled && $('level').disabled, 'no hay papel ni nivel');
    const enter = (cruce) => cruce.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    for (const k of [0, 1, 2]) {
        enter(cruces()[k]);
        if (k === 1) enter(cruces()[k]);
        $('play').click();
    }
    p.exigir(terminada(), 'termina');
    salida.trebol = [$('status').textContent, $('detail').textContent];
    entra('en la ventana');
    p.marcoAbierto.style.width = '360px';
    entra('en el celular');
    p.marcoAbierto.style.width = '';

    // El final, en la app
    const {hash} = $('final-link');
    p.exigir(!$('final').hidden && hash.startsWith('#dibujo-'), 'hay enlace al nudo');
    $('final-link').click();
    p.exigir(!p.app.overlay.isOpen && location.hash === hash, 'se ve en 3D');
    p.cuadros(60);
    return salida;
};
