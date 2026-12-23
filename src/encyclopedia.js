import {EncyclopediaPage} from './ui/encyclopedia-page.js';
import {keepOffline} from './ui/install.js';
import {connectLanguageLinks} from './ui/language.js';
import {EncyclopediaId, findElement} from './ui/page.js';
import {STRINGS} from './ui/strings.js';

// Antes que el resto: si algo falla, igual se puede cambiar de idioma
connectLanguageLinks(document);
keepOffline(window);
try {
    new EncyclopediaPage(document).start();
} catch (error) {
    console.error(error);
    const message = findElement(document, EncyclopediaId.ERROR);
    message.textContent = STRINGS.encyclopedia.error;
    message.hidden = false;
}
