import {findElement, TheoryId} from './ui/page.js';
import {STRINGS} from './ui/strings.js';
import {TheoryPage} from './ui/theory-page.js';

try {
    new TheoryPage(document).start();
} catch (error) {
    console.error(error);
    const message = findElement(document, TheoryId.ERROR);
    message.textContent = STRINGS.theory.error;
    message.hidden = false;
}
