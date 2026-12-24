/** La app en inglés, en un celular chico: textos, páginas de adentro, carteles que entran y cambio de idioma. */
import onPhone from './welcome-phone.js';

export const viewport = [360, 640];
export const page = 'en/index.html';
export const withWelcome = true;

export default async (p) => {
    p.expect(p.$('knot-name').textContent === 'Trefoil', 'el nudo se llama en inglés');
    await onPhone(p);
    const topics = p.$('topics');
    p.expect(topics.scrollWidth <= topics.clientWidth, 'entran todos los temas');

    // Las páginas de adentro
    const frameElement = () => p.openFrame?.contentDocument;
    document.querySelector('.topbar a[href="theory.html"]').click();
    await p.until(() => frameElement()?.querySelector('#theory-catalog td'), 'la teoría calcula sus tablas');
    p.expect(frameElement().documentElement.lang === 'en' && frameElement().getElementById('theory-linking').textContent
        .includes('Linking number'), 'la teoría, en inglés');
    p.$('overlay-close').click();
    document.querySelector('.topbar a[href="encyclopedia.html"]').click();
    await p.until(() => frameElement()?.getElementById('encyclopedia-groups')?.textContent.includes('3 crossings'),
        'la enciclopedia, en inglés');
    p.$('overlay-close').click();

    // De un idioma al otro, en un marco para no perder esta página
    const app = document.createElement('iframe');
    app.style.cssText = 'position: fixed; inset: 0; height: 640px; border: 0';
    const barFits = () => {
        for (const width of [320, 346, 360, 386, 801]) {
            app.style.width = `${width}px`;
            const bar = app.contentDocument.querySelector('.topbar');
            const {right} = bar.lastElementChild.getBoundingClientRect();
            const title = bar.querySelector('h1').getBoundingClientRect();
            p.expect(right <= width && bar.scrollWidth <= width && title.right < right,
                `la barra entra en ${width} px: llega a ${Math.max(right, bar.scrollWidth)}`);
        }
    };
    app.src = 'index.html#hopf';
    document.body.append(app);
    const language = () => app.contentDocument?.readyState === 'complete' && app.contentWindow.nudario
        && app.contentDocument.documentElement.lang;
    await p.until(() => language() === 'en', 'carga en inglés');
    barFits();
    app.contentDocument.querySelector('#language-choice a[hreflang="es"]').click();
    await p.until(() => language() === 'es', 'pasa al español');
    barFits();
    p.expect(app.contentWindow.location.hash === '#hopf' && localStorage.getItem('nudario-language') === 'es',
        'con el mismo nudo, y lo recuerda');
    app.contentDocument.querySelector('#language-choice a[hreflang="en"]').click();
    await p.until(() => language() === 'en', 'y vuelve');
    app.src = '../index.html#hopf';
    await p.until(() => language() === 'en' && app.contentWindow.location.hash === '#hopf',
        'elegido el inglés, la página en español pasa a él');
    app.remove();
};
