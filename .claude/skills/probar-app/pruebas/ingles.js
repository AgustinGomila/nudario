/** La app en inglés, en un celular chico: textos, páginas de adentro, carteles que entran y cambio de idioma. */
import enCelular from './bienvenida-celular.js';

export const ventana = [360, 640];
export const pagina = 'en/index.html';
export const conBienvenida = true;

export default async (p) => {
    p.exigir(p.$('knot-name').textContent === 'Trefoil', 'el nudo se llama en inglés');
    await enCelular(p);
    const temas = p.$('topics');
    p.exigir(temas.scrollWidth <= temas.clientWidth, 'entran todos los temas');

    // Las páginas de adentro
    const marco = () => p.marcoAbierto?.contentDocument;
    document.querySelector('.topbar a[href="teoria.html"]').click();
    await p.hasta(() => marco()?.querySelector('#theory-catalog td'), 'la teoría calcula sus tablas');
    p.exigir(marco().documentElement.lang === 'en' && marco().getElementById('theory-linking').textContent
        .includes('Linking number'), 'la teoría, en inglés');
    p.$('overlay-close').click();
    document.querySelector('.topbar a[href="enciclopedia.html"]').click();
    await p.hasta(() => marco()?.getElementById('encyclopedia-groups')?.textContent.includes('3 crossings'),
        'la enciclopedia, en inglés');
    p.$('overlay-close').click();

    // De un idioma al otro, en un marco para no perder esta página
    const app = document.createElement('iframe');
    app.style.cssText = 'position: fixed; inset: 0; height: 640px; border: 0';
    const entraLaBarra = () => {
        for (const ancho of [320, 346, 360, 386, 801]) {
            app.style.width = `${ancho}px`;
            const barra = app.contentDocument.querySelector('.topbar');
            const {right} = barra.lastElementChild.getBoundingClientRect();
            const titulo = barra.querySelector('h1').getBoundingClientRect();
            p.exigir(right <= ancho && barra.scrollWidth <= ancho && titulo.right < right,
                `la barra entra en ${ancho} px: llega a ${Math.max(right, barra.scrollWidth)}`);
        }
    };
    app.src = 'index.html#hopf';
    document.body.append(app);
    const idioma = () => app.contentDocument?.readyState === 'complete' && app.contentWindow.nudario
        && app.contentDocument.documentElement.lang;
    await p.hasta(() => idioma() === 'en', 'carga en inglés');
    entraLaBarra();
    app.contentDocument.querySelector('#language-choice a[hreflang="es"]').click();
    await p.hasta(() => idioma() === 'es', 'pasa al español');
    entraLaBarra();
    p.exigir(app.contentWindow.location.hash === '#hopf' && localStorage.getItem('nudario-language') === 'es',
        'con el mismo nudo, y lo recuerda');
    app.contentDocument.querySelector('#language-choice a[hreflang="en"]').click();
    await p.hasta(() => idioma() === 'en', 'y vuelve');
    app.src = '../index.html#hopf';
    await p.hasta(() => idioma() === 'en' && app.contentWindow.location.hash === '#hopf',
        'elegido el inglés, la página en español pasa a él');
    app.remove();
};
