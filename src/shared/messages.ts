import type { MessageHandlers, RequestOf, ResponseOf } from './contract';
import { logDiagnostic } from './diagnosticLog';
import { MessageType, type ExtensionMessage, type ExtensionResponse } from './types';

/** Signing in to Google can take a while. */
export const CONNECT_GOOGLE_DRIVE_TIMEOUT_MS = 120_000;

/** Asks the background for something. Rejects when it fails, so a result is always a success. */
export function sendMessage<K extends MessageType>(
  type: K,
  payload: RequestOf<K>,
  timeoutMs = 30_000,
): Promise<{ success: true; data: ResponseOf<K> }> {
  return new Promise((resolve, reject) => {
    const fail = (reason: string) => {
      clearTimeout(timer);
      logDiagnostic('error', 'ui.sendMessage', reason, `type=${type}`);
      reject(new Error(reason));
    };
    const timer = setTimeout(
      () => fail(`Message ${type} timed out after ${timeoutMs}ms`),
      timeoutMs,
    );

    const message: ExtensionMessage = { type, payload };
    chrome.runtime.sendMessage(message, (response?: ExtensionResponse<ResponseOf<K>>) => {
      const { lastError } = chrome.runtime;
      if (lastError) return fail(lastError.message ?? 'Unknown chrome.runtime error');
      if (!response) return fail(`Message ${type} received no response`);
      if (!response.success) return fail(response.error ?? `Message ${type} failed`);
      clearTimeout(timer);
      resolve({ success: true, data: response.data as ResponseOf<K> });
    });
  });
}

/** What a content script, which runs on someone else's page, may ask for. */
const ALLOWED_FROM_PAGES: ReadonlySet<MessageType> = new Set([
  MessageType.GET_CONTENT_PREFS,
  MessageType.RESOLVE_POSTER,
  MessageType.RESOLVE_PAGE_CANDIDATE,
  MessageType.GET_TITLE_DETAILS,
  MessageType.GET_WORK_DETAILS,
  MessageType.ADD_TO_LIST,
  MessageType.ADD_TO_ARCHIVE,
  MessageType.REMOVE_FROM_LIBRARY,
  MessageType.CHECK_LIBRARY_STATUS,
  MessageType.CHECK_ARCHIVE_STATUS,
  MessageType.OPEN_DETAIL,
  MessageType.OPEN_CAPTURE_CANVAS,
]);

interface MessageRouterOptions {
  /** Awaited before every handler. A failure here is logged, and the handler still runs. */
  onBeforeDispatch?: () => Promise<unknown>;
}

/** Answers every message in the background: checks the sender, then calls its handler. */
export function createMessageRouter(
  handlers: Partial<MessageHandlers>,
  { onBeforeDispatch }: MessageRouterOptions = {},
): void {
  chrome.runtime.onMessage.addListener(
    (
      { type, payload }: ExtensionMessage,
      sender: chrome.runtime.MessageSender,
      sendResponse: (response: ExtensionResponse) => void,
    ) => {
      if (!isExtensionPage(sender) && !ALLOWED_FROM_PAGES.has(type)) {
        const origin = originOf(sender.url);
        console.warn(`[Subsume] Blocked unauthorized message type ${type} from origin ${origin}`);
        logDiagnostic('warn', 'bg.router', `Blocked message ${type}`, origin);
        sendResponse({
          success: false,
          error: `Unauthorized message type for this origin: ${type}`,
        });
        return false;
      }

      // The type names the handler, so its payload is the one that handler takes.
      const handler = handlers[type] as
        | ((payload: unknown, sender: chrome.runtime.MessageSender) => unknown)
        | undefined;
      if (!handler) {
        logDiagnostic('warn', 'bg.router', `Unknown message type: ${type}`);
        sendResponse({ success: false, error: `Unknown message type: ${type}` });
        return false;
      }

      const answer = async () => {
        await onBeforeDispatch?.().catch((err) => {
          console.error('[Subsume] Error in onBeforeDispatch:', err);
        });
        return handler(payload, sender);
      };
      answer().then(
        (data) => sendResponse({ success: true, data }),
        (err) => {
          const error = err instanceof Error ? err.message : String(err);
          logDiagnostic('error', 'bg.handler', error, `type=${type}`);
          sendResponse({ success: false, error });
        },
      );
      return true; // Keeps the channel open for the answer.
    },
  );
}

function isExtensionPage(sender: chrome.runtime.MessageSender): boolean {
  return sender.url?.startsWith(chrome.runtime.getURL('')) ?? false;
}

function originOf(url: string | undefined): string {
  if (!url) return '';
  try {
    return new URL(url).origin;
  } catch {
    return '[invalid-url]';
  }
}
