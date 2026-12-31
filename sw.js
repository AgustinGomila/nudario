/**
 * sw.js — Service worker: guarda la app para abrirla sin conexión.
 *
 * Con conexión todo viene de la red, así que publicar un cambio alcanza para que se vea. La copia guardada se renueva
 * entera cada vez que se abre la app, para no mezclar módulos de dos versiones, y solo se usa si la red falla.
 */

/** El almacenamiento es de todo el dominio, que puede tener otras páginas. */
const CACHE = 'nudario';

/** Todo lo que la app necesita para andar: `tests/offline.test.js` comprueba que no falte ni sobre nada. */
const FILES = [
    'icon.svg',
    'index.html',
    'theory.html',
    'encyclopedia.html',
    'practical-knots.html',
    'decorative-knots.html',
    'game.html',
    'en/index.html',
    'en/theory.html',
    'en/encyclopedia.html',
    'en/practical-knots.html',
    'en/decorative-knots.html',
    'en/game.html',
    'styles/dialogs.css',
    'styles/encyclopedia.css',
    'styles/game.css',
    'styles/live.css',
    'styles/main.css',
    'styles/mobile.css',
    'styles/overlay.css',
    'styles/panel.css',
    'styles/practical.css',
    'styles/stage.css',
    'styles/theory.css',
    'styles/topbar.css',
    'src/app/app.js',
    'src/app/benchmark.js',
    'src/app/device.js',
    'src/app/diagnostics.js',
    'src/app/drawn-scene.js',
    'src/app/four-surface.js',
    'src/app/frame-times.js',
    'src/app/keyboard-controls.js',
    'src/app/knot-modes.js',
    'src/app/knot-session.js',
    'src/app/knot-surface.js',
    'src/app/live-samples.js',
    'src/app/move-history.js',
    'src/app/navigation.js',
    'src/app/pointer-controls.js',
    'src/app/relaxation-worker.js',
    'src/app/remote-relaxation.js',
    'src/app/simulation-budget.js',
    'src/app/steady-relaxation.js',
    'src/core/dynamics/relaxer.js',
    'src/core/dynamics/strain.js',
    'src/core/dynamics/untangler.js',
    'src/core/dynamics/wave.js',
    'src/core/games/knotting-game.js',
    'src/core/games/unknotting.js',
    'src/core/geometry/average-crossings.js',
    'src/core/geometry/curvature.js',
    'src/core/geometry/curves.js',
    'src/core/geometry/four-turn.js',
    'src/core/geometry/rotation.js',
    'src/core/geometry/segments.js',
    'src/core/geometry/solid-angle.js',
    'src/core/geometry/superpose.js',
    'src/core/geometry/tumble.js',
    'src/core/geometry/vectors.js',
    'src/core/geometry/writhe.js',
    'src/core/gradual.js',
    'src/core/pace.js',
    'src/core/knots/braid.js',
    'src/core/knots/catalog.js',
    'src/core/knots/celtic.js',
    'src/core/knots/chinese-weave.js',
    'src/core/knots/composite-knots.js',
    'src/core/knots/decorative.js',
    'src/core/knots/diagram-code.js',
    'src/core/knots/digits.js',
    'src/core/knots/drawing.js',
    'src/core/knots/encyclopedia.js',
    'src/core/knots/entries.js',
    'src/core/knots/generators.js',
    'src/core/knots/identify.js',
    'src/core/knots/isfahan-medallion.js',
    'src/core/knots/knot-table.js',
    'src/core/knots/knot.js',
    'src/core/knots/monkey-fist.js',
    'src/core/knots/perko-pair.js',
    'src/core/knots/redraw.js',
    'src/core/knots/tangles.js',
    'src/core/knots/torus-knots.js',
    'src/core/knots/unlinks.js',
    'src/core/rope/contacts.js',
    'src/core/rope/practical-knots.js',
    'src/core/rope/rope.js',
    'src/core/rope/trial.js',
    'src/core/rope/tying.js',
    'src/core/topology/alexander-steps.js',
    'src/core/topology/alexander.js',
    'src/core/topology/arc-presentation.js',
    'src/core/topology/coloring.js',
    'src/core/topology/crossing-change.js',
    'src/core/topology/crossing-join.js',
    'src/core/topology/crossings.js',
    'src/core/topology/diagram.js',
    'src/core/topology/equilibrium-search.js',
    'src/core/topology/equilibrium.js',
    'src/core/topology/grid-drawing.js',
    'src/core/topology/invariants.js',
    'src/core/topology/jones.js',
    'src/core/topology/knot-automaton.js',
    'src/core/topology/reidemeister.js',
    'src/core/topology/seifert-grid.js',
    'src/core/topology/seifert-mesh.js',
    'src/core/topology/seifert-surface.js',
    'src/decorative.js',
    'src/encyclopedia.js',
    'src/game.js',
    'src/main.js',
    'src/practical.js',
    'src/render/arc-painter.js',
    'src/render/camera.js',
    'src/render/diagram-marks.js',
    'src/render/diagram-outline.js',
    'src/render/diagram-strokes.js',
    'src/render/draw-order.js',
    'src/render/gl-program.js',
    'src/render/knot-pieces.js',
    'src/render/knot-renderer.js',
    'src/render/marble.js',
    'src/render/matrix.js',
    'src/render/orbit-camera.js',
    'src/render/paint.js',
    'src/render/piece-renderer.js',
    'src/render/projection-room.js',
    'src/render/ribbon-mesh.js',
    'src/render/ride-camera.js',
    'src/render/room-renderer.js',
    'src/render/room-shaders.js',
    'src/render/rope-mesh.js',
    'src/render/rope-renderer.js',
    'src/render/rope-shaders.js',
    'src/render/rope-shape.js',
    'src/render/solid-files.js',
    'src/render/solid.js',
    'src/render/strand-color.js',
    'src/render/surface-renderer.js',
    'src/render/thumbnail.js',
    'src/render/tube-mesh.js',
    'src/render/tube-shaders.js',
    'src/render/vertex-layout.js',
    'src/theory.js',
    'src/ui/active-layers.js',
    'src/ui/alexander-dialog.js',
    'src/ui/alternation-figure.js',
    'src/ui/arc-figure.js',
    'src/ui/automaton-bench.js',
    'src/ui/benchmark-dialog.js',
    'src/ui/braid-bench.js',
    'src/ui/braid-figure.js',
    'src/ui/celtic-bench.js',
    'src/ui/celtic-dialog.js',
    'src/ui/celtic-editor.js',
    'src/ui/chirality-bench.js',
    'src/ui/coloring-bench.js',
    'src/ui/control-panel.js',
    'src/ui/crossing-buttons.js',
    'src/ui/decorative-page.js',
    'src/ui/diagnostics-panel.js',
    'src/ui/diagram-svg.js',
    'src/ui/drawing-dialog.js',
    'src/ui/encyclopedia-page.js',
    'src/ui/export-dialog.js',
    'src/ui/floating-labels.js',
    'src/ui/game-page.js',
    'src/ui/install.js',
    'src/ui/keyboard-pen.js',
    'src/ui/keys.js',
    'src/ui/knot-text.js',
    'src/ui/language.js',
    'src/ui/live-panel.js',
    'src/ui/old-addresses.js',
    'src/ui/page-overlay.js',
    'src/ui/page.js',
    'src/ui/perko-bench.js',
    'src/ui/polynomial-text.js',
    'src/ui/practical-page.js',
    'src/ui/rope-buttons.js',
    'src/ui/save-file.js',
    'src/ui/settings.js',
    'src/ui/strand-paths.js',
    'src/ui/string-parts.js',
    'src/ui/shape-charts.js',
    'src/ui/strings-en.js',
    'src/ui/strings-es.js',
    'src/ui/strings.js',
    'src/ui/theme.js',
    'src/ui/theory-page.js',
    'src/ui/topic-pager.js',
    'src/ui/topic-tabs.js',
    'src/ui/tour-guide.js',
    'src/ui/tour-options.js',
    'src/ui/tours.js',
    'src/ui/turn-with-pointer.js',
    'src/ui/twist-charts.js',
    'src/ui/unknotting-card.js',
    'src/ui/view-options.js',
    'src/ui/welcome.js',
];

/** Baja todo y recién entonces lo guarda: si algo falla, queda la copia anterior. */
async function saveCopy() {
    const copies = await Promise.all(FILES.map(async (path) => {
        const response = await fetch(path, {cache: 'no-cache', priority: 'low'});
        if (!response.ok) throw new Error(`${path}: ${response.status}`);
        return new Response(await response.blob());
    }));
    const cache = await caches.open(CACHE);
    await Promise.all(FILES.map((path, k) => cache.put(path, copies[k])));
}

/**
 * Lo guardado para un pedido.
 * @param {string} address — una carpeta es su index.html
 * @returns {Promise<Response>}
 */
async function savedCopy(address) {
    const url = new URL(address);
    if (url.pathname.endsWith('/')) url.pathname += 'index.html';
    const cache = await caches.open(CACHE);
    return await cache.match(url.href, {ignoreSearch: true}) ?? Response.error();
}

self.addEventListener('install', (event) => {
    self.skipWaiting();
    event.waitUntil(saveCopy());
});

self.addEventListener('fetch', (event) => {
    const {request} = event;
    if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
    const online = fetch(request);
    event.respondWith(online.catch(() => savedCopy(request.url)));
    // Al abrir la app, no con las páginas que se ven adentro
    if (request.destination === 'document') {
        event.waitUntil(online.then(saveCopy).catch(() => { /* sin red, sigue la copia que había */
        }));
    }
});
