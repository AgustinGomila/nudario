import {App} from './app/app.js';
import {keepOffline, offerInstall} from './ui/install.js';
import {connectLanguageLinks} from './ui/language.js';
import {ElementId, findElement} from './ui/page.js';
import {STRINGS} from './ui/strings.js';

// Antes que el resto: si algo falla, igual se puede cambiar de idioma
connectLanguageLinks(document);
keepOffline(window);
offerInstall(document);
try {
    const app = new App(document);
    app.start();
    // Acceso desde la consola y las pruebas de navegador
    window.nudario = app;
} catch (error) {
    console.error(error);
    const message = findElement(document, ElementId.ERROR);
    message.textContent = STRINGS.startError;
    message.hidden = false;
}
