import {keepOffline} from './ui/install.js';
import {connectLanguageLinks} from './ui/language.js';
import {findElement, TheoryId} from './ui/page.js';
import {STRINGS} from './ui/strings.js';
import {TheoryPage} from './ui/theory-page.js';
import {TopicPager} from './ui/topic-pager.js';

// Antes que el resto: si algo falla, igual se puede cambiar de idioma y de tema
connectLanguageLinks(document);
new TopicPager(document).start();
keepOffline(window);
try {
    new TheoryPage(document).start();
} catch (error) {
    console.error(error);
    const message = findElement(document, TheoryId.ERROR);
    message.textContent = STRINGS.theory.error;
    message.hidden = false;
}
