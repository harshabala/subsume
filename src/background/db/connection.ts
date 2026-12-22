import { openDB } from 'idb';
import {
  LIBRARY_STORES,
  MEDIA_STORES,
  PEOPLE_STORES,
  writeLibrary,
  writeMedia,
  writePerson,
} from './mirror';
import {
  DB_NAME,
  DB_VERSION,
  upgradeSchema,
  type Database,
  type StoreName,
  type SubsumeDB,
  type WriteTx,
} from './schema';

/** Set in chrome.storage.local once the original stores have been copied to the catalogue. */
export const MIGRATION_V4_COMPLETE_KEY = 'subsume_migration_v4_complete';

let opening: Promise<Database> | null = null;

export function getDb(): Promise<Database> {
  opening ??= openDB<SubsumeDB>(DB_NAME, DB_VERSION, { upgrade: upgradeSchema })
    .then(async (db) => {
      await migrateV3ToV4IfNeeded(db);
      return db;
    })
    .catch((err) => {
      opening = null; // Let the next caller try again.
      throw err;
    });
  return opening;
}

/** Runs `work` in one transaction: all of it is saved, or none of it. */
export async function write<T>(
  stores: StoreName[],
  work: (tx: WriteTx) => Promise<T>,
  db?: Database,
): Promise<T> {
  const tx = (db ?? (await getDb())).transaction(stores, 'readwrite');
  try {
    const result = await work(tx);
    await tx.done;
    return result;
  } catch (err) {
    tx.done.catch(() => {}); // The error below is the one worth reporting.
    try {
      tx.abort();
    } catch {
      // It already aborted on its own.
    }
    throw err;
  }
}

/**
 * Copies the original stores into the catalogue for people who installed before v4. Safe to
 * repeat, and the flag is only set once everything has been copied.
 */
export async function migrateV3ToV4IfNeeded(database?: Database): Promise<void> {
  const db = database ?? (await getDb());
  if (await isMigrated()) return;

  if (!(await isCatalogueComplete(db))) {
    await write(
      [...new Set([...MEDIA_STORES, ...LIBRARY_STORES, ...PEOPLE_STORES])],
      async (tx) => {
        for (const item of await tx.objectStore('media').getAll()) await writeMedia(tx, item);
        for (const item of await tx.objectStore('library').getAll()) await writeLibrary(tx, item);
        for (const person of await tx.objectStore('people').getAll()) await writePerson(tx, person);
      },
      db,
    );
  }

  await chrome.storage.local.set({ [MIGRATION_V4_COMPLETE_KEY]: true }).catch(() => {});
}

async function isMigrated(): Promise<boolean> {
  try {
    const flags = await chrome.storage.local.get(MIGRATION_V4_COMPLETE_KEY);
    return Boolean(flags[MIGRATION_V4_COMPLETE_KEY]);
  } catch {
    return false; // Copying again is harmless.
  }
}

async function isCatalogueComplete(db: Database): Promise<boolean> {
  const pairs = [
    ['media', 'works'],
    ['library', 'relationships'],
    ['people', 'creators'],
  ] as const;
  for (const [original, copy] of pairs) {
    if ((await db.count(copy)) < (await db.count(original))) return false;
  }
  return true;
}
