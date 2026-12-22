/**
 * What a script on someone else's page may do. The page never learns what else is in the archive,
 * and Subsume never records which page a title came from.
 */
import type { MessageHandlers } from '@/shared/contract';
import { isSafeNavMediaId } from '@/shared/mediaIds';
import {
  MessageType,
  type LibraryItem,
  type MediaItem,
  type PageEntry,
  type SpottedTitle,
} from '@/shared/types';
import { archiveChanged } from '../changes';
import { knownTitle } from '../knownTitles';
import { enrichStored, resolveTitle, store } from '../lookup';
import { openTitle } from '../openTab';
import { originHostFromSender, tryConsumeOriginRateLimit } from '../originRateLimit';
import {
  getAllLibraryItems,
  getAllMediaMap,
  getLibraryItem,
  getPreferences,
  removeEntry,
} from '../storage';
import { sameWork } from '../wiki';
import { keep } from './journal';

const MAX_TITLE = 200;
const MAX_PHRASES = 40;
/** An undo from a page only ever takes back what was just added. */
const UNDO_FOR = 60_000;

/** Pages can send anything, so only a plain title gets through. */
export function readSpotted(raw: unknown): SpottedTitle | null {
  const { title, year, type, isbn, author } = (raw ?? {}) as Partial<SpottedTitle>;
  if (typeof title !== 'string' || !title.trim() || title.length > MAX_TITLE) return null;
  return {
    title: title.trim(),
    year: Number.isInteger(year) && year! > 1800 && year! < 2200 ? year : undefined,
    type: type === 'movie' || type === 'tv' || type === 'book' ? type : undefined,
    isbn: typeof isbn === 'string' && isbn.length <= 20 ? isbn : undefined,
    author: typeof author === 'string' && author.length <= 80 ? author.trim() || undefined : undefined,
  };
}

const entry = (media: MediaItem, item: LibraryItem): PageEntry => ({
  mediaId: media.id,
  title: media.canonicalTitle,
  status: item.status,
  rating: item.userRating,
});

async function findKept(spotted: SpottedTitle): Promise<PageEntry | null> {
  const library = (await getAllLibraryItems()).filter(({ sample }) => !sample);
  const media = await getAllMediaMap(library.map(({ mediaId }) => mediaId));
  const item = library.find(({ mediaId }) => {
    const mine = media[mediaId];
    return mine && (!spotted.type || spotted.type === mine.type) && sameWork(spotted, mine);
  });
  return item ? entry(media[item.mediaId], item) : null;
}

/** Looks the title up and keeps it. Null when no source knows it. */
export async function keepSpotted(
  spotted: SpottedTitle,
): Promise<(PageEntry & { isNew: boolean }) | null> {
  const kept = await findKept(spotted);
  if (kept) return { ...kept, isNew: false };
  const found = await resolveTitle(spotted);
  if (!found) return null;
  const media = await store(found);
  const existing = await getLibraryItem(media.id);
  if (existing && !existing.sample) return { ...entry(media, existing), isNew: false };
  const item = await keep(media.id);
  void enrichStored(media.id).then(archiveChanged, () => {});
  return { ...entry(media, item), isNew: !existing };
}

export function isHostnameDisabled(hostname: string, disabled: string[]): boolean {
  const host = hostname.toLowerCase();
  return disabled.some((domain) => {
    const rule = domain.trim().toLowerCase().replace(/^\./, '');
    return rule !== '' && (host === rule || host.endsWith(`.${rule}`));
  });
}

export const pageHandlers = {
  [MessageType.GET_CONTENT_PREFS]: async ({ hostname }) => {
    const { hoverCardsEnabled, disabledDomains } = await getPreferences();
    return {
      hoverEnabled: hoverCardsEnabled && !isHostnameDisabled(String(hostname), disabledDomains),
    };
  },

  /** Answers from the list inside the extension. It says nothing about the person or their shelf. */
  [MessageType.KNOWN_TITLE]: async (payload) => {
    const phrases = Array.isArray(payload?.phrases) ? payload.phrases : [];
    const likely = phrases.slice(0, MAX_PHRASES).filter((phrase) => typeof phrase === 'string' && phrase.length <= MAX_TITLE);
    return likely.length ? knownTitle(likely, payload.isAboutBooks === true) : null;
  },

  [MessageType.CHECK_TITLE]: async (payload) => {
    const spotted = readSpotted(payload);
    return spotted && findKept(spotted);
  },

  [MessageType.KEEP_FROM_PAGE]: async (payload, sender) => {
    const spotted = readSpotted(payload);
    if (!spotted) return null;
    if (!tryConsumeOriginRateLimit(originHostFromSender(sender), 'keep').allowed) {
      throw new Error('That is a lot at once. Try again in a minute.');
    }
    return keepSpotted(spotted);
  },

  [MessageType.UNDO_KEEP]: async (payload) => {
    const mediaId = payload?.mediaId;
    if (typeof mediaId !== 'string' || !isSafeNavMediaId(mediaId)) return { done: false };
    const item = await getLibraryItem(mediaId);
    const justAdded = item && Date.now() - item.addedAt < UNDO_FOR && item.userRating === undefined;
    if (!justAdded) return { done: false };
    await removeEntry(mediaId);
    archiveChanged();
    return { done: true };
  },

  [MessageType.OPEN_TITLE]: async (payload) => {
    if (typeof payload?.mediaId !== 'string' || !isSafeNavMediaId(payload.mediaId)) {
      return { done: false };
    }
    await openTitle(payload.mediaId);
    return { done: true };
  },
} satisfies Partial<MessageHandlers>;
