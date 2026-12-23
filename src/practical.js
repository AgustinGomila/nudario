import {keepOffline} from './ui/install.js';
import {connectLanguageLinks} from './ui/language.js';
import {findElement, PracticalId} from './ui/page.js';
import {PracticalPage} from './ui/practical-page.js';
import {STRINGS} from './ui/strings.js';

// Antes que el resto: si algo falla, igual se puede cambiar de idioma
connectLanguageLinks(document);
keepOffline(window);
try {
    new PracticalPage(document).start();
} catch (error) {
    console.error(error);
    const message = findElement(document, PracticalId.ERROR);
    message.textContent = STRINGS.practical.error;
    message.hidden = false;
}
