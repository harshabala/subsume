import type { ImportLibraryData, WeeklyDigest } from '@/shared/types';
import { isValidPersonItem } from '@/shared/validation';
import { mergeMediaItems } from '../mediaMerge';
import { getDb, write } from './connection';
import { deleteEntry } from './library';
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
  isValidRemoval,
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
  'removed',
];

/** The whole archive as one file. Settings and API keys are never part of it. */
export async function exportLibraryData(): Promise<ImportLibraryData> {
  const db = await getDb();
  const tx = db.transaction(BACKUP_STORES, 'readonly');

  // Untouched samples are ours, not the owner's.
  const all = await tx.objectStore('library').getAll();
  const library = all.filter((item) => !item.sample);
  const samples = new Set(all.filter((item) => item.sample).map((item) => item.mediaId));
  const own = <T extends { workId: string }>(rows: T[]) => rows.filter((row) => !samples.has(row.workId));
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
    works: (await tx.objectStore('works').getAll()).filter((work) => kept.has(work.id)),
    bookEditions: await tx.objectStore('book_editions').getAll(),
    relationships: own(await tx.objectStore('relationships').getAll()),
    experiences: own(await tx.objectStore('experiences').getAll()),
    reflections: own(await tx.objectStore('reflections').getAll()),
    creators: await tx.objectStore('creators').getAll(),
    workRelations: await tx.objectStore('work_relations').getAll(),
    removed: await tx.objectStore('removed').getAll(),
  };
  for (const [name, rows] of Object.entries(extras)) {
    if (rows.length > 0) Object.assign(data, { [name]: rows });
  }

  const digest = await tx.objectStore('preferences').get('digest');
  if (digest) data.weeklyDigest = digest as WeeklyDigest;
  return data;
}

interface ImportOptions {
  /** The owner picked this file, so it may bring back a title they once took out. */
  bringBack?: boolean;
}

/**
 * Brings another copy of the archive into this one: a backup file, or the one in the cloud. For
 * each title the newer version wins, whichever side it is on. Rows that do not hold up are
 * skipped; if the write fails, nothing changes.
 */
export async function importLibraryData(
  data: ImportLibraryData,
  { bringBack = false }: ImportOptions = {},
): Promise<void> {
  await write(BACKUP_STORES, async (tx) => {
    // The catalogue goes first, so mirroring the original rows adds to it.
    for (const row of valid('work', data.works, isValidCatalogWork)) {
      await tx.objectStore('works').put(row);
    }
    for (const row of valid('book edition', data.bookEditions, isValidBookEdition)) {
      await tx.objectStore('book_editions').put(row);
    }
    for (const row of valid('work relation', data.workRelations, isValidWorkRelation)) {
      await tx.objectStore('work_relations').put(row);
    }
    for (const row of valid('media item', data.media, isValidMediaItem)) {
      const known = await tx.objectStore('media').get(row.id);
      // The one looked up last speaks first, so two devices settle on the same record.
      const newer = (row.enrichedAt ?? 0) > (known?.enrichedAt ?? 0);
      await writeMedia(tx, !known ? row : newer ? mergeMediaItems(known, row) : mergeMediaItems(row, known));
    }

    for (const { mediaId, at } of valid('removal', data.removed, isValidRemoval)) {
      const mine = await tx.objectStore('library').get(mediaId);
      if (mine && !mine.sample && mine.updatedAt > at) continue;
      await deleteEntry(tx, mediaId);
      await tx.objectStore('removed').put({ mediaId, at });
    }

    const relationships = valid('relationship', data.relationships, isValidRelationship);
    const experiences = valid('experience', data.experiences, isValidExperience);
    const reflections = valid('reflection', data.reflections, isValidReflection);
    for (const row of valid('library item', data.library, isValidLibraryItem)) {
      const mine = await tx.objectStore('library').get(row.mediaId);
      if (mine && !mine.sample && mine.updatedAt >= row.updatedAt) continue;
      const gone = await tx.objectStore('removed').get(row.mediaId);
      if (gone && gone.at >= row.updatedAt && !bringBack) continue;
      await tx.objectStore('removed').delete(row.mediaId);
      const relationship = relationships.find((r) => r.workId === row.mediaId);
      if (relationship) await tx.objectStore('relationships').put(relationship);
      // Its history goes first, or writing the entry would start a new one from the notes.
      for (const past of experiences) {
        if (past.workId === row.mediaId) await tx.objectStore('experiences').put(past);
      }
      for (const past of reflections) {
        if (past.workId === row.mediaId) await tx.objectStore('reflections').put(past);
      }
      await writeLibrary(
        tx,
        normalizeLibraryItem(gone && bringBack ? { ...row, updatedAt: Date.now() } : row),
      );
    }

    // What was written about a title only comes along if the title is here.
    const isHere = async (workId: string) =>
      (await tx.objectStore('removed').get(workId)) === undefined;
    for (const row of experiences) {
      if (await isHere(row.workId)) await tx.objectStore('experiences').put(row);
    }
    for (const row of reflections) {
      if (await isHere(row.workId)) await tx.objectStore('reflections').put(row);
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
