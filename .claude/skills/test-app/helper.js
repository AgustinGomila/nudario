/**
 * helper.js — Lo que recibe cada prueba, dentro de la página.
 *
 * Una prueba exporta por defecto `async (p) => output`. La salida se compara campo por campo
 * contra la otra versión, así que no debe depender del tiempo: el bucle de la app queda
 * detenido y se avanza con frames(n).
 */

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Un cuadro de los que cuenta la app: así cada uno vale por uno justo. */
const FRAME_MS = 1000 / 60;

/**
 * Espera a que se cumpla una condición; falla si no llega.
 * @param {function(): *} condition
 * @param {string|function(): string} [text] — qué se esperaba; función: se arma al fallar, con lo que haya entonces
 * @param {number} [ms]
 */
async function until(condition, text = String(condition), ms = 15_000) {
    for (const end = performance.now() + ms; performance.now() < end; await wait(30)) {
        if (condition()) return;
    }
    throw new Error(`no se cumplió en ${ms} ms: ${typeof text === 'function' ? text() : text}`);
}

/** FNV-1a de los bytes, en hexadecimal: compara estados y dibujos sin guardarlos. */
function hash(values) {
    const bytes = new Uint8Array(values.buffer, values.byteOffset, values.byteLength);
    let h = 2166136261;
    for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619);
    return (h >>> 0).toString(16).padStart(8, '0');
}

class TestCase {
    constructor(app) {
        this.app = app;
        this.drawings = {};
        this._clock = 1000;
        // Desde acá los cuadros los pide la prueba; el que ya estaba pedido cae en esta función vacía
        this._frame = app._onFrame.bind(app);
        app._onFrame = () => {
        };
        // Lo que pasó hasta ahora es del reloj de verdad
        app._lastFrame = this._clock;
        // El otro hilo va por su cuenta: con él, dos corridas no darían lo mismo. Lo prueba el caso `thread`
        if (app.remote) app.remote.isEnabled = false;
        // Los eventos de prueba no tienen un puntero real que capturar
        app.renderer.canvas.setPointerCapture = () => {
        };
    }

    $(id) {
        const el = document.getElementById(id);
        if (!el) throw new Error(`no existe #${id}`);
        return el;
    }

    expect(condition, text) {
        if (!condition) throw new Error(`no se cumple: ${text}`);
    }

    /** Para lo que no se puede avanzar con frames(n), como una página que carga: ver until(), arriba. */
    until(condition, text, ms) {
        return until(condition, text, ms);
    }

    /**
     * Abre una página en un marco que tapa la app.
     * @param {string} page
     * @param {HTMLIFrameElement} [frameElement] — uno ya abierto, para cambiarle la página
     * @returns {Promise<HTMLIFrameElement>} con la página cargada
     */
    async openPage(page, frameElement = document.createElement('iframe')) {
        frameElement.style.cssText = 'position: fixed; inset: 0; z-index: 9; width: 100%; height: 100%; border: 0';
        if (!frameElement.isConnected) document.body.append(frameElement);
        await new Promise((ready) => {
            frameElement.onload = ready;
            frameElement.src = page;
        });
        return frameElement;
    }

    /**
     * Muestra un tema de la teoría, como con un enlace.
     * @param {HTMLIFrameElement} frameElement — con la página cargada
     * @param {string} id — de su sección
     */
    async openTopic({contentWindow, contentDocument}, id) {
        contentWindow.location.hash = id;
        await until(() => contentDocument.getElementById(id).checkVisibility(), `se ve el tema ${id}`);
    }

    /** El marco de la página abierta en la ventana sobre la app; null si no hay. */
    get openFrame() {
        return this.$('overlay').querySelector('iframe:not([hidden])');
    }

    /** Carga un nudo del catálogo desde cero, como al tocar su tarjeta. */
    load(id) {
        this.app.load(id);
    }

    /** Cambia un control como lo haría el usuario. */
    change(id, value) {
        const el = this.$(id);
        if (el.type === 'checkbox') el.checked = value;
        else el.value = value;
        for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, {bubbles: true}));
    }

    /** Elige una opción entre varias. @param {string} group — OptionGroup @param {string} value */
    choose(group, value) {
        document.querySelector(`input[name="${group}"][value="${value}"]`).click();
    }

    press(key) {
        document.body.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true}));
    }

    /** Avanza y dibuja n cuadros. */
    frames(n, ms = FRAME_MS) {
        // Con el reloj quieto, el tope de tiempo por cuadro no corta pasos en una máquina lenta
        performance.now = () => this._clock;
        try {
            for (let k = 0; k < n; k++) this._frame(this._clock += ms);
        } finally {
            delete performance.now;
        }
    }

    /**
     * Detiene el bucle de una página abierta en un marco: con el reloj de verdad, lo que avanza depende de lo ocupada
     * que esté la máquina.
     * @param {Window} viewport
     * @returns {Promise<function(number=): void>} avanza n cuadros
     */
    async freeze(viewport) {
        let clock = 1e6, requested = null;   // más que el reloj de verdad: el primer cuadro no va hacia atrás
        viewport.requestAnimationFrame = (frame) => {
            requested = frame;
        };
        viewport.performance.now = () => clock;
        // El último que pidió con el reloj de verdad
        await until(() => requested);
        return (n = 1) => {
            for (let k = 0; k < n; k++) requested(clock += FRAME_MS);
        };
    }

    /** Evento de mouse sobre el lienzo. `x`, `y`: −1..1, como los da camera.project(). */
    pointer(type, x, y, options = {}) {
        const {canvas} = this.app.renderer, {left, top, width, height} = canvas.getBoundingClientRect();
        canvas.dispatchEvent(new PointerEvent(type, {
            pointerId: 1, pointerType: 'mouse', button: type === 'pointermove' ? -1 : 0, bubbles: true,
            cancelable: true,
            clientX: left + width * (x + 1) / 2, clientY: top + height * (1 - y) / 2, ...options,
        }));
    }

    /** Avanza un cuadro con los datos al día y devuelve lo que se ve, más la huella de la cuerda y del dibujo. */
    snapshot() {
        const {app} = this;
        app._lastMeasure = -Infinity;
        app._measured = false;
        app._scene?.forget();   // quieto no se dibuja de nuevo, y WebGL no conserva lo anterior
        this.frames(1);
        const drawing = this._drawing();   // en la misma tarea: WebGL no conserva el dibujo después
        const panel = document.querySelector('.panel');
        this.expect(panel.scrollWidth <= panel.clientWidth, 'el panel no se desborda a lo ancho');
        // En pantalla ancha solo se desplaza el panel
        this.expect(innerWidth <= 800 || document.documentElement.scrollHeight <= innerHeight,
            'la página no se desplaza');
        return {
            knot: this.$('knot-name').textContent, phase: this.$('phase').textContent, steps: app.session.steps,
            data: Object.fromEntries([...panel.querySelectorAll('dt')]
                .map((dt) => [dt.textContent, dt.nextElementSibling.textContent])),
            walls: [...document.querySelectorAll('#wall-labels > span')].filter((s) => !s.hidden)
                .map((s) => s.textContent),
            rope: hash(app.session.knot.positions), drawing,
        };
    }

    _drawing() {
        const {canvas} = this.app.renderer, gl = canvas.getContext('webgl2');
        this.expect(gl.getError() === gl.NO_ERROR, 'WebGL sin errores');
        const copy = new OffscreenCanvas(canvas.width, canvas.height).getContext('2d', {willReadFrequently: true});
        copy.drawImage(canvas, 0, 0);
        const {data} = copy.getImageData(0, 0, canvas.width, canvas.height);
        const key = `${canvas.width}x${canvas.height} ${hash(data)}`;
        this.drawings[key] ??= compress(data);
        return key;
    }
}

/** gzip en base64, para devolverle los píxeles al corredor. */
async function compress(data) {
    const blob = await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
    const url = await new Promise((r) => {
        const reader = new FileReader();
        reader.onload = () => r(reader.result);
        reader.readAsDataURL(blob);
    });
    return url.slice(url.indexOf(',') + 1);
}

/** Entrada del corredor. */
export async function run(module) {
    await until(() => window.nudario?.session.knot);
    const p = new TestCase(window.nudario);
    const {default: test, withWelcome} = await import(module);
    if (!withWelcome) document.getElementById('welcome-close')?.click();
    const output = await test(p) ?? {};
    const drawings = {};
    for (const [key, promise] of Object.entries(p.drawings)) drawings[key] = await promise;
    return {output, drawings};
}
