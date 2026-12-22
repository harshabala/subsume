import type { LibraryItem, MediaItem } from '@/shared/types';
import { SEED_LIBRARY, SEED_MEDIA } from '../seedData';
import { SEED_BOOKS, seedBookEntries } from '../seedBooks';
import { getDb, write } from './connection';
import { LIBRARY_STORES, MEDIA_STORES, writeLibrary, writeMedia } from './mirror';
import { deleteEntry, ENTRY_STORES } from './library';

const OFFERED_KEY = 'subsume_samples_offered';
const BOOKS_OFFERED_KEY = 'subsume_book_samples_offered';
/** Samples from earlier versions that are no longer offered. */
const RETIRED = ['seed_mi_fallout'];

/** Puts the samples that are missing on the shelf. Never touches a title already there. */
export const addSamples = (): Promise<void> =>
  addMissing([...SEED_MEDIA, ...SEED_BOOKS], [...SEED_LIBRARY, ...seedBookEntries()]);

async function addMissing(media: MediaItem[], library: LibraryItem[]): Promise<void> {
  await write([...new Set([...MEDIA_STORES, ...LIBRARY_STORES])], async (tx) => {
    for (const item of media) {
      if (!(await tx.objectStore('media').get(item.id))) await writeMedia(tx, item);
    }
    for (const item of library) {
      if (!(await tx.objectStore('library').get(item.mediaId))) await writeLibrary(tx, item);
    }
  });
}

/** Takes away only the samples the owner never touched. */
export async function clearSamples(): Promise<void> {
  await write(ENTRY_STORES, async (tx) => {
    for (const item of await tx.objectStore('library').getAll()) {
      if (item.sample) await deleteEntry(tx, item.mediaId);
    }
  });
}

/** Takes retired samples off shelves that already have them, unless the owner made one their own. */
export async function retireSamples(): Promise<void> {
  await write(ENTRY_STORES, async (tx) => {
    for (const id of RETIRED) {
      if ((await tx.objectStore('library').get(id))?.sample) await deleteEntry(tx, id);
    }
  });
}

/** A new install starts with a full shelf. It is offered once, so an emptied shelf stays empty. */
export async function offerSamplesOnce(): Promise<void> {
  const stored = await chrome.storage.local.get(OFFERED_KEY);
  if (stored[OFFERED_KEY]) return;
  const db = await getDb();
  if ((await db.count('library')) === 0) await addSamples();
  await chrome.storage.local.set({ [OFFERED_KEY]: true });
}

/** Shelves from before there were book samples get them once, but only while the others are still up. */
export async function offerBooksOnce(): Promise<void> {
  const stored = await chrome.storage.local.get(BOOKS_OFFERED_KEY);
  if (stored[BOOKS_OFFERED_KEY]) return;
  const db = await getDb();
  if ((await db.getAll('library')).some(({ sample }) => sample)) await addMissing(SEED_BOOKS, seedBookEntries());
  await chrome.storage.local.set({ [BOOKS_OFFERED_KEY]: true });
}
