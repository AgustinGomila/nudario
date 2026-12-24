/**
 * ayuda.js — Lo que recibe cada prueba, dentro de la página.
 *
 * Una prueba exporta por defecto `async (p) => salida`. La salida se compara campo por campo
 * contra la otra versión, así que no debe depender del tiempo: el bucle de la app queda
 * detenido y se avanza con cuadros(n).
 */

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const FRAME_MS = 16;

/**
 * Espera a que se cumpla una condición; falla si no llega.
 * @param {function(): *} condicion
 * @param {string|function(): string} [texto] — qué se esperaba; función: se arma al fallar, con lo que haya entonces
 * @param {number} [ms]
 */
async function hasta(condicion, texto = String(condicion), ms = 15_000) {
    for (const fin = performance.now() + ms; performance.now() < fin; await esperar(30)) {
        if (condicion()) return;
    }
    throw new Error(`no se cumplió en ${ms} ms: ${typeof texto === 'function' ? texto() : texto}`);
}

/** FNV-1a de los bytes, en hexadecimal: compara estados y dibujos sin guardarlos. */
function huella(valores) {
    const bytes = new Uint8Array(valores.buffer, valores.byteOffset, valores.byteLength);
    let h = 2166136261;
    for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619);
    return (h >>> 0).toString(16).padStart(8, '0');
}

class Prueba {
    constructor(app) {
        this.app = app;
        this.dibujos = {};
        this._reloj = 1000;
        // Desde acá los cuadros los pide la prueba; el que ya estaba pedido cae en esta función vacía
        this._cuadro = app._onFrame.bind(app);
        app._onFrame = () => {
        };
        // Los eventos de prueba no tienen un puntero real que capturar
        app.renderer.canvas.setPointerCapture = () => {
        };
    }

    $(id) {
        const el = document.getElementById(id);
        if (!el) throw new Error(`no existe #${id}`);
        return el;
    }

    exigir(condicion, texto) {
        if (!condicion) throw new Error(`no se cumple: ${texto}`);
    }

    /** Para lo que no se puede avanzar con cuadros(n), como una página que carga: ver hasta(), arriba. */
    hasta(condicion, texto, ms) {
        return hasta(condicion, texto, ms);
    }

    /**
     * Abre una página en un marco que tapa la app.
     * @param {string} pagina
     * @param {HTMLIFrameElement} [marco] — uno ya abierto, para cambiarle la página
     * @returns {Promise<HTMLIFrameElement>} con la página cargada
     */
    async abrirPagina(pagina, marco = document.createElement('iframe')) {
        marco.style.cssText = 'position: fixed; inset: 0; z-index: 9; width: 100%; height: 100%; border: 0';
        if (!marco.isConnected) document.body.append(marco);
        await new Promise((listo) => {
            marco.onload = listo;
            marco.src = pagina;
        });
        return marco;
    }

    /** El marco de la página abierta en la ventana sobre la app; null si no hay. */
    get marcoAbierto() {
        return this.$('overlay').querySelector('iframe:not([hidden])');
    }

    /** Carga un nudo del catálogo desde cero, como al tocar su tarjeta. */
    cargar(id) {
        this.app.load(id);
    }

    /** Cambia un control como lo haría el usuario. */
    cambiar(id, valor) {
        const el = this.$(id);
        if (el.type === 'checkbox') el.checked = valor;
        else el.value = valor;
        for (const tipo of ['input', 'change']) el.dispatchEvent(new Event(tipo, {bubbles: true}));
    }

    tecla(key) {
        document.body.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true}));
    }

    /** Avanza y dibuja n cuadros. */
    cuadros(n) {
        // Con el reloj quieto, el tope de tiempo por cuadro no corta pasos en una máquina lenta
        performance.now = () => this._reloj;
        try {
            for (let k = 0; k < n; k++) this._cuadro(this._reloj += FRAME_MS);
        } finally {
            delete performance.now;
        }
    }

    /**
     * Detiene el bucle de una página abierta en un marco: con el reloj de verdad, lo que avanza depende de lo ocupada
     * que esté la máquina.
     * @param {Window} ventana
     * @returns {Promise<function(number=): void>} avanza n cuadros
     */
    async detener(ventana) {
        let reloj = 1e6, pedido = null;   // más que el reloj de verdad: el primer cuadro no va hacia atrás
        ventana.requestAnimationFrame = (cuadro) => {
            pedido = cuadro;
        };
        ventana.performance.now = () => reloj;
        // El último que pidió con el reloj de verdad
        await hasta(() => pedido);
        return (n = 1) => {
            for (let k = 0; k < n; k++) pedido(reloj += FRAME_MS);
        };
    }

    /** Evento de mouse sobre el lienzo. `x`, `y`: −1..1, como los da camera.project(). */
    puntero(tipo, x, y, opciones = {}) {
        const {canvas} = this.app.renderer, {left, top, width, height} = canvas.getBoundingClientRect();
        canvas.dispatchEvent(new PointerEvent(tipo, {
            pointerId: 1, pointerType: 'mouse', button: tipo === 'pointermove' ? -1 : 0, bubbles: true,
            cancelable: true,
            clientX: left + width * (x + 1) / 2, clientY: top + height * (1 - y) / 2, ...opciones,
        }));
    }

    /** Avanza un cuadro con los datos al día y devuelve lo que se ve, más la huella de la cuerda y del dibujo. */
    foto() {
        const {app} = this;
        app._lastMeasure = -Infinity;
        app._measured = false;
        app._scene?.forget();   // quieto no se dibuja de nuevo, y WebGL no conserva lo anterior
        this.cuadros(1);
        const dibujo = this._dibujo();   // en la misma tarea: WebGL no conserva el dibujo después
        const panel = document.querySelector('.panel');
        this.exigir(panel.scrollWidth <= panel.clientWidth, 'el panel no se desborda a lo ancho');
        // En pantalla ancha solo se desplaza el panel
        this.exigir(innerWidth <= 800 || document.documentElement.scrollHeight <= innerHeight,
            'la página no se desplaza');
        return {
            nudo: this.$('knot-name').textContent, fase: this.$('phase').textContent, pasos: app.session.steps,
            datos: Object.fromEntries([...panel.querySelectorAll('dt')]
                .map((dt) => [dt.textContent, dt.nextElementSibling.textContent])),
            paredes: [...document.querySelectorAll('#wall-labels > span')].filter((s) => !s.hidden)
                .map((s) => s.textContent),
            cuerda: huella(app.session.knot.positions), dibujo,
        };
    }

    _dibujo() {
        const {canvas} = this.app.renderer, gl = canvas.getContext('webgl2');
        this.exigir(gl.getError() === gl.NO_ERROR, 'WebGL sin errores');
        const copia = new OffscreenCanvas(canvas.width, canvas.height).getContext('2d', {willReadFrequently: true});
        copia.drawImage(canvas, 0, 0);
        const {data} = copia.getImageData(0, 0, canvas.width, canvas.height);
        const clave = `${canvas.width}x${canvas.height} ${huella(data)}`;
        this.dibujos[clave] ??= comprimir(data);
        return clave;
    }
}

/** gzip en base64, para devolverle los píxeles al corredor. */
async function comprimir(datos) {
    const blob = await new Response(new Blob([datos]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
    const url = await new Promise((r) => {
        const lector = new FileReader();
        lector.onload = () => r(lector.result);
        lector.readAsDataURL(blob);
    });
    return url.slice(url.indexOf(',') + 1);
}

/** Entrada del corredor. */
export async function correr(modulo) {
    await hasta(() => window.nudario?.session.knot);
    const p = new Prueba(window.nudario);
    const {default: prueba, conBienvenida} = await import(modulo);
    if (!conBienvenida) document.getElementById('welcome-close')?.click();
    const salida = await prueba(p) ?? {};
    const dibujos = {};
    for (const [clave, promesa] of Object.entries(p.dibujos)) dibujos[clave] = await promesa;
    return {salida, dibujos};
}
