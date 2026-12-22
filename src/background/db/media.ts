import { normalizeYear } from '@/shared/year';
import type { MediaItem, MediaType } from '@/shared/types';
import { SEED_MEDIA } from '../seedData';
import { getDb, write } from './connection';
import { MEDIA_STORES, writeMedia } from './mirror';

export function putMediaItem(item: MediaItem): Promise<void> {
  return putMediaItems([item]);
}

export async function putMediaItems(items: MediaItem[]): Promise<void> {
  await write(MEDIA_STORES, async (tx) => {
    for (const item of items) await writeMedia(tx, { ...item, year: normalizeYear(item.year) });
  });
}

export async function getMediaItem(id: string): Promise<MediaItem | undefined> {
  const db = await getDb();
  return db.get('media', id);
}

export async function findMediaByTitle(
  title: string,
  year?: number,
): Promise<MediaItem | undefined> {
  const db = await getDb();
  const matches = await db.getAllFromIndex('media', 'by-canonical', title);
  return matches.find((item) => !year || item.year === year);
}

/** Fuzzy title and author search across what is stored and the seed catalogue. */
export async function searchMediaByQuery(
  query: string,
  type?: MediaType,
  limit = 10,
): Promise<MediaItem[]> {
  const wanted = query.trim().toLowerCase();
  if (!wanted) return [];

  const overlaps = (text: string) => {
    const lower = text.toLowerCase();
    return lower.includes(wanted) || wanted.includes(lower);
  };

  const db = await getDb();
  const stored = await db.getAll('media');
  const storedIds = new Set(stored.map((item) => item.id));
  return [...stored, ...SEED_MEDIA.filter((item) => !storedIds.has(item.id))]
    .filter((item) => !type || item.type === type)
    .filter((item) =>
      [item.canonicalTitle, item.originalTitle, ...(item.authors ?? [])].some(
        (text) => text && overlaps(text),
      ),
    )
    .slice(0, limit);
}

export async function getAllMediaMap(ids: string[]): Promise<Record<string, MediaItem>> {
  const db = await getDb();
  const tx = db.transaction('media', 'readonly');
  const map: Record<string, MediaItem> = {};
  
  await Promise.all(
    ids.map(async (id) => {
      const item = await tx.store.get(id);
      if (item) map[id] = item;
    })
  );
  
  return map;
}
