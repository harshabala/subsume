import type { LibraryItem } from '@/shared/types';
import {
  SEED_CATALOGUE_VERSION,
  SEED_CATALOGUE_VERSION_KEY,
  SEED_LIBRARY,
  SEED_MEDIA,
  SEED_PEOPLE,
  SEED_PEOPLE_OBSOLETE_IDS,
} from '../seedData';
import { getDb, write } from './connection';
import {
  LIBRARY_STORES,
  MEDIA_STORES,
  PEOPLE_STORES,
  writeLibrary,
  writeMedia,
  writePerson,
} from './mirror';
import type { StoreName } from './schema';

const SEED_STORES: StoreName[] = [
  ...new Set([...MEDIA_STORES, ...LIBRARY_STORES, ...PEOPLE_STORES]),
];

export interface SeedMergeResult {
  mediaUpserted: number;
  libraryAdded: number;
  libraryUpdated: number;
  peopleUpserted: number;
}

/** Fills an empty archive with the demo one. Returns false, and does nothing, if it is in use. */
export async function seedDemoLibraryIfEmpty(): Promise<boolean> {
  return write(SEED_STORES, async (tx) => {
    if ((await tx.objectStore('library').count()) > 0) return false;
    for (const item of SEED_MEDIA) await writeMedia(tx, item);
    for (const item of SEED_LIBRARY) await writeLibrary(tx, item);
    if ((await tx.objectStore('people').count()) === 0) {
      for (const person of SEED_PEOPLE) await writePerson(tx, person);
    }
    return true;
  });
}

/** Adds missing catalogue titles and people, and refreshes the facts about those already here. */
export async function mergeSeedCatalog({ includeLibrary = true } = {}): Promise<SeedMergeResult> {
  const result = { mediaUpserted: 0, libraryAdded: 0, libraryUpdated: 0, peopleUpserted: 0 };

  await write(SEED_STORES, async (tx) => {
    for (const item of SEED_MEDIA) {
      await writeMedia(tx, { ...(await tx.objectStore('media').get(item.id)), ...item });
      result.mediaUpserted++;
    }

    for (const item of includeLibrary ? SEED_LIBRARY : []) {
      const existing = await tx.objectStore('library').get(item.mediaId);
      const next = existing ? withMissingNotes(existing, item) : item;
      if (!next) continue;
      await writeLibrary(tx, next);
      if (existing) result.libraryUpdated++;
      else result.libraryAdded++;
    }

    for (const person of SEED_PEOPLE) {
      const existing = await tx.objectStore('people').get(person.id);
      await writePerson(tx, {
        ...person,
        ...existing,
        // Who they are comes from the catalogue; following them is the owner's.
        name: person.name,
        role: person.role,
        filmographyIds: person.filmographyIds,
        knownFor: person.knownFor,
        biography: person.biography,
        profileImageUrl: person.profileImageUrl,
      });
      result.peopleUpserted++;
    }

    // Rows that older catalogues filed under the wrong TMDb id.
    for (const id of SEED_PEOPLE_OBSOLETE_IDS) await tx.objectStore('people').delete(id);
  });

  return result;
}

/** On startup, when this version ships a newer catalogue than the one stored. */
export async function mergeSeedCatalogIfVersionBehind(): Promise<void> {
  const stored = await chrome.storage.local.get(SEED_CATALOGUE_VERSION_KEY);
  if (Number(stored[SEED_CATALOGUE_VERSION_KEY] ?? 0) >= SEED_CATALOGUE_VERSION) return;
  await getDb();
  await mergeSeedCatalog({ includeLibrary: false });
  await chrome.storage.local.set({ [SEED_CATALOGUE_VERSION_KEY]: SEED_CATALOGUE_VERSION });
}

/** The entry with notes it lacks, or null when it needs nothing. Never replaces the owner's. */
function withMissingNotes(existing: LibraryItem, seed: LibraryItem): LibraryItem | null {
  if (existing.notes) return null;
  // Notes were once stored as userNotes.
  const { userNotes } = existing as { userNotes?: unknown };
  if (typeof userNotes === 'string' && userNotes) {
    return { ...existing, notes: userNotes, updatedAt: Date.now() };
  }
  if (!seed.notes) return null;
  return {
    ...existing,
    status: seed.status ?? existing.status,
    userRating: seed.userRating ?? existing.userRating,
    notes: seed.notes,
    sanctuaryIntent: seed.sanctuaryIntent ?? existing.sanctuaryIntent,
    updatedAt: Date.now(),
  };
}
