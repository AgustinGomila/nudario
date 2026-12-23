import {EncyclopediaPage} from './ui/encyclopedia-page.js';
import {EncyclopediaId, findElement} from './ui/page.js';
import {STRINGS} from './ui/strings.js';

try {
    new EncyclopediaPage(document).start();
} catch (error) {
    console.error(error);
    const message = findElement(document, EncyclopediaId.ERROR);
    message.textContent = STRINGS.encyclopedia.error;
    message.hidden = false;
}
