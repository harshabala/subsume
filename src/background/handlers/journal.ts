import type { MessageHandlers } from '@/shared/contract';
import { cleanParts } from '@/shared/journal';
import { MessageType, type EntryChange, type LibraryItem, type LibraryStatus } from '@/shared/types';
import { archiveChanged } from '../changes';
import { enrichStored, store } from '../lookup';
import {
  getLibraryItem,
  getReflectionsForWork,
  intentForStatus,
  isValidMediaItem,
  putBackEntry,
  putLibraryItem,
  removeEntry,
} from '../storage';

const STATUSES: readonly LibraryStatus[] = ['to-watch', 'watching', 'watched', 'abandoned'];
const HISTORY_KEPT = 50;

const isSeen = ({ status }: Pick<LibraryItem, 'status'>) => status === 'watched' || status === 'abandoned';

export function applyChange(item: LibraryItem, change: EntryChange, now = Date.now()): LibraryItem {
  // Anything the owner touches is theirs, not a sample.
  const { sample: _sample, ...next } = item;

  if (change.status && STATUSES.includes(change.status)) next.status = change.status;
  if (typeof change.rating === 'number' && change.rating >= 1 && change.rating <= 10) {
    if (next.userRating !== change.rating) {
      next.ratingHistory = [...(next.ratingHistory ?? []), { rating: change.rating, at: now }].slice(
        -HISTORY_KEPT,
      );
    }
    next.userRating = change.rating;
    // A score means they have seen it.
    if (!change.status && !isSeen(next)) next.status = 'watched';
  }
  if (change.rating === null) delete next.userRating;
  if (change.loved) next.loved = cleanParts(change.loved);
  if (change.missed) {
    next.missed = cleanParts(change.missed).filter((part) => !next.loved?.includes(part));
  }
  if (typeof change.again === 'boolean') next.again = change.again;
  if (change.again === null) delete next.again;
  if (typeof change.notes === 'string') {
    next.notes = change.notes.trim() || undefined;
    delete next.emotionalRecall; // The journal text now holds what it said.
  }

  if (!isSeen(next)) delete next.contemplatedAt;
  else if (!isSeen(item)) next.contemplatedAt = now;
  next.sanctuaryIntent = intentForStatus(next.status);
  return next;
}

export async function keep(mediaId: string, change: EntryChange = {}): Promise<LibraryItem> {
  const now = Date.now();
  const existing = await getLibraryItem(mediaId);
  const item = applyChange(
    existing ?? { mediaId, status: 'to-watch', addedAt: now, updatedAt: now },
    change,
  );
  await putLibraryItem(item);
  archiveChanged();
  return item;
}

export const journalHandlers = {
  [MessageType.KEEP]: async ({ media, change }) => {
    if (!isValidMediaItem(media)) throw new Error('That title is missing something Subsume needs.');
    await store(media);
    const item = await keep(media.id, change);
    // The credits teach the recommendations, so they are fetched without holding up the save.
    void enrichStored(media.id).then(archiveChanged, () => {});
    return item;
  },

  [MessageType.SAVE_ENTRY]: async ({ mediaId, change }) =>
    (await getLibraryItem(mediaId)) ? keep(mediaId, change) : null,

  [MessageType.REMOVE]: async ({ mediaId }) => {
    const removed = await removeEntry(mediaId);
    if (removed) archiveChanged();
    return removed;
  },

  [MessageType.PUT_BACK]: async (entry) => {
    await putBackEntry(entry);
    archiveChanged();
    return { done: true };
  },

  [MessageType.GET_REFLECTIONS]: async ({ mediaId }) =>
    (await getReflectionsForWork(mediaId)).sort((a, b) => b.createdAt - a.createdAt),
} satisfies Partial<MessageHandlers>;
