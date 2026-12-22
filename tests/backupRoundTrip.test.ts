import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
  exportLibraryData,
  getDb,
  getReflectionsForWork,
  getRelationship,
  getWork,
  importLibraryData,
  putExperience,
  putLibraryItem,
  putMediaItem,
  putReflection,
  putRelationship,
  putWork,
  removeLibraryItem,
  seedDemoLibraryIfEmpty,
} from '@/background/storage';
import type { LibraryItem, MediaItem } from '@/shared/types';

const BOOK: MediaItem = {
  id: 'openlibrary_work_OL1W',
  canonicalTitle: 'The Dispossessed',
  type: 'book',
  year: 1974,
  genres: [],
  ratings: [],
  providers: [],
};

const KEPT: LibraryItem = {
  mediaId: BOOK.id,
  status: 'watching',
  notes: 'True journey is return.',
  addedAt: 1,
  updatedAt: 1,
};

async function keepBook() {
  await putMediaItem(BOOK);
  await putLibraryItem({ ...KEPT });
  const work = (await getWork(BOOK.id))!;
  await putWork({
    ...work,
    bookDetails: { authors: ['Ursula K. Le Guin'], series: 'Hainish Cycle' } as never,
  });
  await putRelationship({
    ...(await getRelationship(BOOK.id))!,
    preferredEditionId: 'edition_1',
    currentExperienceId: 'experience_1',
    latestReflectionExcerpt: 'The wall.',
  });
  await putExperience({ id: 'experience_1', workId: BOOK.id, kind: 'read' } as never);
  for (const reflection of await getReflectionsForWork(BOOK.id)) {
    await (await getDb()).delete('reflections', reflection.id);
  }
  await putReflection({
    id: 'reflection_1',
    workId: BOOK.id,
    kind: 'first_impression',
    body: 'The wall.',
    createdAt: 5,
    updatedAt: 5,
  });
}

describe('backup', () => {
  it('brings back everything it saved, on an empty device', async () => {
    await keepBook();
    const { exportedAt: _before, ...saved } = await exportLibraryData();

    const db = await getDb();
    for (const store of db.objectStoreNames) await db.clear(store);
    await importLibraryData(structuredClone(saved));

    const { exportedAt: _after, ...restored } = await exportLibraryData();
    // The mirrored copy of a title records when it was last written.
    const works = saved.works!.map((work) => ({ ...work, updatedAt: expect.any(Number) }));
    expect(restored).toEqual({ ...saved, works });
  });
});

describe('removing a title', () => {
  it('takes its reflections and experiences with it, or changes nothing', async () => {
    await keepBook();
    const db = await getDb();
    const real = IDBObjectStore.prototype.delete;
    IDBObjectStore.prototype.delete = function (this: IDBObjectStore, key) {
      if (this.name === 'reflections') throw new Error('disk full');
      return real.call(this, key);
    };
    await removeLibraryItem(BOOK.id).catch(() => {});
    IDBObjectStore.prototype.delete = real;
    expect(await db.get('library', BOOK.id)).toBeDefined();
    expect(await getRelationship(BOOK.id)).toBeDefined();

    await removeLibraryItem(BOOK.id);
    expect(await db.get('library', BOOK.id)).toBeUndefined();
    expect(await getReflectionsForWork(BOOK.id)).toEqual([]);
    expect(await db.getAll('experiences')).toEqual([]);
  });
});

describe('the demo archive', () => {
  it('reaches the catalogue as well as the pages', async () => {
    const db = await getDb();
    for (const store of db.objectStoreNames) await db.clear(store);
    expect(await seedDemoLibraryIfEmpty()).toBe(true);
    expect(await db.count('relationships')).toBe(await db.count('library'));
    expect(await db.count('works')).toBe(await db.count('media'));
    expect(await seedDemoLibraryIfEmpty()).toBe(false);
  });
});
