import {DecorativePage} from './ui/decorative-page.js';
import {keepOffline} from './ui/install.js';
import {connectLanguageLinks} from './ui/language.js';
import {DecorativeId, findElement} from './ui/page.js';
import {STRINGS} from './ui/strings.js';

// Antes que el resto: si algo falla, igual se puede cambiar de idioma
connectLanguageLinks(document);
keepOffline(window);
try {
    new DecorativePage(document).start();
} catch (error) {
    console.error(error);
    const message = findElement(document, DecorativeId.ERROR);
    message.textContent = STRINGS.decorative.error;
    message.hidden = false;
}
