import type { ImportLibraryData, WeeklyDigest } from '@/shared/types';
import { isValidPersonItem } from '@/shared/validation';
import { getDb, write } from './connection';
import { writeLibrary, writeMedia, writePerson } from './mirror';
import type { StoreName } from './schema';
import {
  isValidBookEdition,
  isValidCatalogWork,
  isValidCreator,
  isValidExperience,
  isValidLibraryItem,
  isValidMediaItem,
  isValidReflection,
  isValidRelationship,
  isValidWatchAlert,
  isValidWeeklyDigest,
  isValidWorkRelation,
  normalizeLibraryItem,
} from './validate';

const BACKUP_STORES: StoreName[] = [
  'library',
  'media',
  'people',
  'alerts',
  'preferences',
  'works',
  'book_editions',
  'relationships',
  'experiences',
  'reflections',
  'creators',
  'work_relations',
];

/** The whole archive as one file. Settings and API keys are never part of it. */
export async function exportLibraryData(): Promise<ImportLibraryData> {
  const db = await getDb();
  const tx = db.transaction(BACKUP_STORES, 'readonly');

  const library = await tx.objectStore('library').getAll();
  const kept = new Set(library.map((item) => item.mediaId));
  const data: ImportLibraryData = {
    schemaVersion: 2,
    exportedAt: Date.now(),
    library,
    media: (await tx.objectStore('media').getAll()).filter((item) => kept.has(item.id)),
    people: await tx.objectStore('people').getAll(),
  };

  const extras: ImportLibraryData = {
    alerts: await tx.objectStore('alerts').getAll(),
    works: await tx.objectStore('works').getAll(),
    bookEditions: await tx.objectStore('book_editions').getAll(),
    relationships: await tx.objectStore('relationships').getAll(),
    experiences: await tx.objectStore('experiences').getAll(),
    reflections: await tx.objectStore('reflections').getAll(),
    creators: await tx.objectStore('creators').getAll(),
    workRelations: await tx.objectStore('work_relations').getAll(),
  };
  for (const [name, rows] of Object.entries(extras)) {
    if (rows.length > 0) Object.assign(data, { [name]: rows });
  }

  const digest = await tx.objectStore('preferences').get('digest');
  if (digest) data.weeklyDigest = digest as WeeklyDigest;
  return data;
}

/**
 * Restores a backup: v2, or the older one with only library, media and people. Rows that do not
 * hold up are skipped; if the write fails, nothing changes.
 */
export async function importLibraryData(data: ImportLibraryData): Promise<void> {
  await write(BACKUP_STORES, async (tx) => {
    // The catalogue goes first, so mirroring the original rows adds to it.
    for (const row of valid('work', data.works, isValidCatalogWork)) {
      await tx.objectStore('works').put(row);
    }
    for (const row of valid('book edition', data.bookEditions, isValidBookEdition)) {
      await tx.objectStore('book_editions').put(row);
    }
    for (const row of valid('relationship', data.relationships, isValidRelationship)) {
      await tx.objectStore('relationships').put(row);
    }
    for (const row of valid('experience', data.experiences, isValidExperience)) {
      await tx.objectStore('experiences').put(row);
    }
    for (const row of valid('reflection', data.reflections, isValidReflection)) {
      await tx.objectStore('reflections').put(row);
    }
    for (const row of valid('work relation', data.workRelations, isValidWorkRelation)) {
      await tx.objectStore('work_relations').put(row);
    }

    for (const row of valid('media item', data.media, isValidMediaItem)) {
      await writeMedia(tx, row);
    }
    for (const row of valid('library item', data.library, isValidLibraryItem)) {
      await writeLibrary(tx, normalizeLibraryItem(row));
    }
    for (const row of valid('person item', data.people, isValidPersonItem)) {
      await writePerson(tx, row);
    }
    // A creator can know more than the person it mirrors, so it goes last.
    for (const row of valid('creator', data.creators, isValidCreator)) {
      await tx.objectStore('creators').put(row);
    }

    for (const row of valid('watch alert', data.alerts, isValidWatchAlert)) {
      await tx.objectStore('alerts').put(row);
    }
    const digest = data.weeklyDigest && [data.weeklyDigest];
    for (const row of valid('weekly digest', digest, isValidWeeklyDigest)) {
      await tx.objectStore('preferences').put(row, 'digest');
    }
  });
}

function valid<T>(what: string, rows: unknown, isValid: (row: unknown) => row is T): T[] {
  if (!Array.isArray(rows)) return [];
  return rows.filter((row): row is T => {
    if (isValid(row)) return true;
    console.warn(`[Subsume] Import skipped invalid ${what}:`, row);
    return false;
  });
}
