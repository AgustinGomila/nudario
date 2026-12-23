import {App} from './app/app.js';
import {ElementId, findElement} from './ui/page.js';
import {STRINGS} from './ui/strings.js';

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
