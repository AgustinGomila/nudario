/** Instalar la app en un celular: el ofrecimiento en la ayuda, la copia sin conexión y el color de la barra. */
export const ventana = [360, 640];

export default async (p) => {
    const seccion = p.$('install'), boton = p.$('install-button');
    // Chrome también puede ofrecerla por su cuenta: se parte de cero
    window.dispatchEvent(new Event('appinstalled'));
    p.$('help').showPopover();
    p.exigir(!seccion.checkVisibility(), 'sin ofrecimiento no se muestra');
    let pedidos = 0;
    const ofrecer = () => window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), {
        prompt: () => {
            pedidos++;
        },
    }));
    ofrecer();
    p.exigir(boton.checkVisibility() && !p.$('install-ios').checkVisibility(), 'el botón, sin lo de iPhone');
    boton.click();
    p.exigir(pedidos === 1 && !seccion.checkVisibility(), 'pide instalar una vez y se esconde');
    ofrecer();
    const {right, bottom} = p.$('help').getBoundingClientRect();
    p.exigir(right <= innerWidth && bottom <= innerHeight, `la ayuda entra entera: llega a ${bottom}`);

    // Acá no es https, así que la app no lo registra sola
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    const guardados = await (await caches.open('nudario')).keys();
    p.exigir(guardados.length > 80, `la copia está completa: ${guardados.length} archivos`);

    const barra = () => [...document.querySelectorAll('meta[name="theme-color"]')].map((meta) => meta.content);
    const claro = barra();
    document.querySelector('input[name="theme"][value="dark"]').click();
    const oscuro = barra();
    document.querySelector('input[name="theme"][value="auto"]').click();
    p.exigir(new Set(claro).size === 1 && claro[0] !== oscuro[0], 'la barra sigue al tema elegido');
    return {claro, oscuro};
};
