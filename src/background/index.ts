import type { MessageHandlers } from '@/shared/contract';
import { logDiagnostic } from '@/shared/diagnosticLog';
import { logger } from '@/shared/logger';
import { createMessageRouter } from '@/shared/messages';
import { setUpContextMenu } from './contextMenu';
import { archiveHandlers } from './handlers/archive';
import { journalHandlers } from './handlers/journal';
import { pageHandlers } from './handlers/pages';
import { settingHandlers, applyKeys } from './handlers/settings';
import { shelfHandlers } from './handlers/shelf';
import { getPreferences, offerBooksOnce, offerSamplesOnce, retireSamples } from './storage';
import { keepInSync } from './sync';

export const handlers: MessageHandlers = {
  ...shelfHandlers,
  ...journalHandlers,
  ...pageHandlers,
  ...settingHandlers,
  ...archiveHandlers,
};

let ready: Promise<unknown> | null = null;

/** The browser stops this worker whenever it likes, so keys are read back before any answer. */
export function getReady(): Promise<unknown> {
  ready ??= Promise.all([getPreferences().then(applyKeys), retireSamples().then(offerSamplesOnce).then(offerBooksOnce)]).catch((err) => {
    ready = null; // The next message tries again.
    logger.error('[Subsume] Could not get ready:', err);
  });
  return ready;
}

void getReady();
createMessageRouter(handlers, { onBeforeDispatch: getReady });
setUpContextMenu();
keepInSync();
// Older versions set alarms for features that are gone.
void clearOldAlarms();

async function clearOldAlarms(): Promise<void> {
  for (const { name } of await chrome.alarms.getAll()) {
    if (!name.startsWith('subsume-sync')) await chrome.alarms.clear(name);
  }
}

logDiagnostic('info', 'bg.startup', 'Background started', `extensionId=${chrome.runtime.id}`);
