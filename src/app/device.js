/** device.js — En qué equipo se está corriendo, hasta donde lo cuenta el navegador. */

/** Lo que Chrome da solo si se lo piden: en Android, `model` es el modelo del teléfono. */
const DETAILS = Object.freeze(['model', 'platform', 'platformVersion']);
/** Cuántas veces se mira el reloj para saber cada cuánto cambia. */
const CLOCK_CHANGES = 20;

/**
 * @param {Window} window
 * @param {{canvas: HTMLCanvasElement, hardware: {gpu: string, samples: number}}} renderer
 * @returns {Promise<import('../ui/benchmark-dialog.js').Device>}
 */
export async function describeDevice({navigator, screen, devicePixelRatio}, {canvas, hardware}) {
    let details = {};
    try {
        details = await navigator.userAgentData?.getHighEntropyValues([...DETAILS]) ?? {};
    } catch { /* no quiso darlos */
    }
    const {model, platform, platformVersion} = details;
    return {
        model: model || null, platform: platform ? `${platform} ${platformVersion ?? ''}`.trim() : null,
        userAgent: navigator.userAgent, cores: navigator.hardwareConcurrency ?? null,
        memory: navigator.deviceMemory ?? null, ...hardware, screen: [screen.width, screen.height],
        pixelRatio: devicePixelRatio, canvas: [canvas.width, canvas.height], touch: navigator.maxTouchPoints > 0,
        clockMs: clockStep(),
    };
}

/** La menor diferencia entre dos horas distintas, en milisegundos. */
function clockStep() {
    let least = Infinity, last = performance.now();
    // Con el reloj detenido, como en las pruebas, no cambia nunca
    for (let changes = 0, looks = 0; changes < CLOCK_CHANGES && looks < 1e6; looks++) {
        const now = performance.now();
        if (now === last) continue;
        least = Math.min(least, now - last);
        last = now;
        changes++;
    }
    return Number.isFinite(least) ? least : 0;
}
