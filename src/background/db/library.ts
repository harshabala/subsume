import type { LibraryItem, RemovedEntry } from '@/shared/types';
import { getDb, write } from './connection';
import { LIBRARY_STORES, writeLibrary } from './mirror';
import type { StoreName, WriteTx } from './schema';
import { normalizeLibraryItem } from './validate';

export async function putLibraryItem(item: LibraryItem): Promise<void> {
  normalizeLibraryItem(item);
  item.updatedAt = Date.now();
  await write([...LIBRARY_STORES, 'removed'], async (tx) => {
    await tx.objectStore('removed').delete(item.mediaId);
    await writeLibrary(tx, item);
  });
}

export async function getLibraryItem(mediaId: string): Promise<LibraryItem | undefined> {
  const db = await getDb();
  const item = await db.get('library', mediaId);
  return item ? normalizeLibraryItem(item) : undefined;
}

/** Every store that holds something about an entry. */
export const ENTRY_STORES: StoreName[] = ['library', 'relationships', 'experiences', 'reflections'];

export async function deleteEntry(tx: WriteTx, mediaId: string): Promise<void> {
  await tx.objectStore('library').delete(mediaId);
  await tx.objectStore('relationships').delete(mediaId);
  for (const name of ['experiences', 'reflections'] as const) {
    const store = tx.objectStore(name);
    for (const id of await store.index('by-work').getAllKeys(mediaId)) await store.delete(id);
  }
}

/** Takes the title out with everything written about it, and hands that back for an undo. */
export async function removeEntry(mediaId: string): Promise<RemovedEntry | null> {
  return write([...ENTRY_STORES, 'removed'], async (tx) => {
    const library = await tx.objectStore('library').get(mediaId);
    if (!library) return null;
    const reflections = await tx.objectStore('reflections').index('by-work').getAll(mediaId);
    await deleteEntry(tx, mediaId);
    if (!library.sample) await tx.objectStore('removed').put({ mediaId, at: Date.now() });
    return { library, reflections };
  });
}

export async function putBackEntry({ library, reflections }: RemovedEntry): Promise<void> {
  await write([...new Set([...LIBRARY_STORES, 'removed' as const])], async (tx) => {
    await tx.objectStore('removed').delete(library.mediaId);
    for (const reflection of reflections) await tx.objectStore('reflections').put(reflection);
    await writeLibrary(tx, { ...library, updatedAt: Date.now() });
  });
}

export async function getAllLibraryItems(): Promise<LibraryItem[]> {
  const db = await getDb();
  const items = await db.getAll('library');
  return items.map(normalizeLibraryItem);
}
