/**
 * What every message between a page and the background carries, and what comes back.
 *
 * To add a message: add it to MessageType, then here. The compiler then asks for its handler,
 * and checks every sender. Content scripts run on other people's pages, so a handler they can
 * reach (see ALLOWED_FROM_PAGES in messages.ts) must still check its payload at runtime.
 */
import type { Reflection } from './catalogTypes';
import type * as T from './types';
import type { MessageType as M } from './types';

/** Messages that say everything by their type. */
type Nothing = Record<string, never>;

interface Exchange<Request, Response> {
  request: Request;
  response: Response;
}

type Done = { done: boolean };

export interface MessageContract {
  // The shelf
  [M.GET_SHELF]: Exchange<Nothing, T.Shelf>;
  [M.GET_PICKS]: Exchange<{ fresh?: boolean }, T.Picks>;
  [M.DISMISS_PICK]: Exchange<{ mediaId: string }, Done>;
  /** With its credits, public scores and where to watch it. */
  [M.GET_TITLE]: Exchange<{ media: T.MediaItem }, T.MediaItem>;
  [M.SEARCH]: Exchange<{ query: string }, T.MediaItem[]>;

  // The journal
  [M.KEEP]: Exchange<{ media: T.MediaItem; change?: T.EntryChange }, T.LibraryItem>;
  [M.SAVE_ENTRY]: Exchange<{ mediaId: string; change: T.EntryChange }, T.LibraryItem | null>;
  [M.REMOVE]: Exchange<{ mediaId: string }, T.RemovedEntry | null>;
  [M.PUT_BACK]: Exchange<T.RemovedEntry, Done>;
  [M.GET_REFLECTIONS]: Exchange<{ mediaId: string }, Reflection[]>;

  // From the pages the owner is browsing
  [M.GET_CONTENT_PREFS]: Exchange<{ hostname: string }, T.ContentPrefs>;
  /** Reads this device only. */
  [M.KNOWN_TITLE]: Exchange<{ phrases: string[]; isAboutBooks: boolean }, T.SpottedTitle | null>;
  [M.CHECK_TITLE]: Exchange<T.SpottedTitle, T.PageEntry | null>;
  [M.KEEP_FROM_PAGE]: Exchange<T.SpottedTitle, (T.PageEntry & { isNew: boolean }) | null>;
  [M.UNDO_KEEP]: Exchange<{ mediaId: string }, Done>;
  [M.OPEN_TITLE]: Exchange<{ mediaId: string }, Done>;

  // Settings
  [M.GET_PREFERENCES]: Exchange<Nothing, T.UserPreferences>;
  [M.SET_PREFERENCES]: Exchange<Partial<T.UserPreferences>, T.UserPreferences>;
  [M.LIST_AI_MODELS]: Exchange<Nothing, string[]>;

  // Moving and keeping the archive
  [M.EXPORT_LIBRARY]: Exchange<Nothing, T.ImportLibraryData>;
  /** The contents of a file the owner picked, so its shape is only known once checked. */
  [M.IMPORT_LIBRARY]: Exchange<unknown, Done>;
  [M.IMPORT_GOODREADS_CSV]: Exchange<T.ImportGoodreadsCsvRequest, T.ImportGoodreadsCsvResponse>;
  [M.ADD_SAMPLES]: Exchange<Nothing, Done>;
  [M.CLEAR_SAMPLES]: Exchange<Nothing, Done>;
  [M.CONNECT_GOOGLE_DRIVE]: Exchange<Nothing, T.SyncStatus>;
  [M.DISCONNECT_GOOGLE_DRIVE]: Exchange<Nothing, T.SyncStatus>;
  [M.GET_SYNC_STATUS]: Exchange<Nothing, T.SyncStatus>;
  [M.SYNC_NOW]: Exchange<Nothing, T.SyncStatus>;
}

export type RequestOf<K extends M> = MessageContract[K]['request'];
export type ResponseOf<K extends M> = MessageContract[K]['response'];

/** One handler for every message. Each handler file covers its share with `satisfies`. */
export type MessageHandlers = {
  [K in M]: (
    payload: RequestOf<K>,
    sender: chrome.runtime.MessageSender,
  ) => ResponseOf<K> | Promise<ResponseOf<K>>;
};
