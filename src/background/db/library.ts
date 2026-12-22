import type { LibraryItem, MediaType } from '@/shared/types';
import { getDb, write } from './connection';
import { LIBRARY_STORES, writeLibrary } from './mirror';
import { normalizeLibraryItem } from './validate';

export async function putLibraryItem(item: LibraryItem): Promise<void> {
  normalizeLibraryItem(item);
  item.updatedAt = Date.now();
  await write(LIBRARY_STORES, (tx) => writeLibrary(tx, item));
}

export async function getLibraryItem(mediaId: string): Promise<LibraryItem | undefined> {
  const db = await getDb();
  const item = await db.get('library', mediaId);
  return item ? normalizeLibraryItem(item) : undefined;
}

/** Takes the title out of the archive with everything written about it. */
export async function removeLibraryItem(mediaId: string): Promise<void> {
  await write(['library', 'relationships', 'experiences', 'reflections'], async (tx) => {
    await tx.objectStore('library').delete(mediaId);
    await tx.objectStore('relationships').delete(mediaId);
    for (const name of ['experiences', 'reflections'] as const) {
      const store = tx.objectStore(name);
      for (const id of await store.index('by-work').getAllKeys(mediaId)) await store.delete(id);
    }
  });
}

export async function getAllLibraryItems(): Promise<LibraryItem[]> {
  const db = await getDb();
  const items = await db.getAll('library');
  return items.map(normalizeLibraryItem);
}

/** Newest first. */
export async function getLibraryPage(
  limit: number,
  offset: number,
  type?: MediaType,
): Promise<LibraryItem[]> {
  const db = await getDb();
  const tx = db.transaction(['library', 'media'], 'readonly');
  const libraryStore = tx.objectStore('library');
  const mediaStore = tx.objectStore('media');
  const index = libraryStore.index('by-added');

  const results: LibraryItem[] = [];
  let cursor = await index.openCursor(null, 'prev');

  let skipped = 0;
  while (cursor) {
    const libItem = cursor.value;

    // Check type if filtered
    let matchesType = true;
    if (type) {
      const mediaItem = await mediaStore.get(libItem.mediaId);
      matchesType = mediaItem?.type === type;
    }

    if (matchesType) {
      if (skipped < offset) {
        skipped++;
      } else {
        results.push(normalizeLibraryItem(libItem));
        if (results.length >= limit) {
          break;
        }
      }
    }

    cursor = await cursor.continue();
  }

  return results;
}
