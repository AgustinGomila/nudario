/** Instalar la app en un celular: el ofrecimiento en la ayuda, la copia sin conexión y el color de la barra. */
export const viewport = [360, 640];

export default async (p) => {
    const section = p.$('install'), button = p.$('install-button');
    // Chrome también puede ofrecerla por su cuenta: se parte de cero
    window.dispatchEvent(new Event('appinstalled'));
    p.$('help').showPopover();
    p.expect(!section.checkVisibility(), 'sin ofrecimiento no se muestra');
    let requests = 0;
    const offer = () => window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), {
        prompt: () => {
            requests++;
        },
    }));
    offer();
    p.expect(button.checkVisibility() && !p.$('install-ios').checkVisibility(), 'el botón, sin lo de iPhone');
    button.click();
    p.expect(requests === 1 && !section.checkVisibility(), 'pide instalar una vez y se esconde');
    offer();
    const {right, bottom} = p.$('help').getBoundingClientRect();
    p.expect(right <= innerWidth && bottom <= innerHeight, `la ayuda entra entera: llega a ${bottom}`);

    // Acá no es https, así que la app no lo registra sola
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    const saved = await (await caches.open('nudario')).keys();
    p.expect(saved.length > 80, `la copia está completa: ${saved.length} archivos`);

    const bar = () => [...document.querySelectorAll('meta[name="theme-color"]')].map((meta) => meta.content);
    const light = bar();
    document.querySelector('input[name="theme"][value="dark"]').click();
    const dark = bar();
    document.querySelector('input[name="theme"][value="auto"]').click();
    p.expect(new Set(light).size === 1 && light[0] !== dark[0], 'la barra sigue al tema elegido');
    return {light, dark};
};
