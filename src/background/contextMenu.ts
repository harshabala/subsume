/** "Add to Subsume" for text the owner selects, on the pages where hovering finds nothing. */
import { logger } from '@/shared/logger';
import { keepSpotted, readSpotted } from './handlers/pages';

const ITEM = 'subsume-add';
const SHOWN_FOR = 3000;

async function answer(text: string, title: string): Promise<void> {
  await chrome.action.setBadgeText({ text });
  await chrome.action.setTitle({ title });
  setTimeout(() => {
    void chrome.action.setBadgeText({ text: '' });
    void chrome.action.setTitle({ title: 'Subsume' });
  }, SHOWN_FOR);
}

/** "Heat (1995)" and "Heat, 1995" both name a year. */
export function parseSelection(text: string): { title: string; year?: number } {
  const match = text.trim().match(/^(.+?)[\s,]*\(?\b((?:19|20)\d{2})\)?$/);
  return match ? { title: match[1], year: Number(match[2]) } : { title: text.trim().replace(/^["“'‘]+|["”'’.,]+$/g, '') };
}

export function setUpContextMenu(): void {
  chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({ id: ITEM, title: 'Add “%s” to Subsume', contexts: ['selection'] }, () => {
      void chrome.runtime.lastError; // It is still there from the last install.
    });
  });
  chrome.contextMenus.onClicked.addListener(async ({ menuItemId, selectionText }) => {
    if (menuItemId !== ITEM) return;
    const spotted = readSpotted(parseSelection(selectionText ?? ''));
    try {
      const kept = spotted && (await keepSpotted(spotted));
      await (kept ? answer('✓', `${kept.title} is on your shelf`) : answer('?', 'Subsume could not find that title'));
    } catch (err) {
      logger.warn('[Subsume] Could not add the selection:', err);
      await answer('!', 'Subsume could not look that up');
    }
  });
}
