import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearSamples,
  exportLibraryData,
  getAllLibraryItems,
  getDb,
  getLibraryItem,
  getReflectionsForWork,
  getRelationship,
  getWork,
  importLibraryData,
  offerBooksOnce, offerSamplesOnce,
  retireSamples,
  putBackEntry,
  putExperience,
  putLibraryItem,
  putMediaItem,
  putReflection,
  putRelationship,
  putWork,
  removeEntry,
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
    await removeEntry(BOOK.id).catch(() => {});
    IDBObjectStore.prototype.delete = real;
    expect(await db.get('library', BOOK.id)).toBeDefined();
    expect(await getRelationship(BOOK.id)).toBeDefined();

    await removeEntry(BOOK.id);
    expect(await db.get('library', BOOK.id)).toBeUndefined();
    expect(await getReflectionsForWork(BOOK.id)).toEqual([]);
    expect(await db.getAll('experiences')).toEqual([]);
  });

  it('can be undone', async () => {
    await keepBook();
    const taken = (await removeEntry(BOOK.id))!;
    await putBackEntry(taken);
    expect(await getLibraryItem(BOOK.id)).toMatchObject({ notes: 'True journey is return.' });
    expect((await getReflectionsForWork(BOOK.id)).map(({ body }) => body)).toContain('The wall.');
    expect((await exportLibraryData()).removed).toBeUndefined();
  });
});

describe('two devices', () => {
  const entry = (rating: number, updatedAt: number): LibraryItem => ({
    mediaId: BOOK.id,
    status: 'watched',
    userRating: rating,
    addedAt: 1,
    updatedAt,
  });
  const copy = (library: LibraryItem[], removed?: { mediaId: string; at: number }[]) =>
    importLibraryData({ schemaVersion: 2, media: [BOOK], library, removed });
  const rating = async () => (await getLibraryItem(BOOK.id))?.userRating;

  beforeEach(async () => {
    const db = await getDb();
    for (const store of db.objectStoreNames) await db.clear(store);
  });

  it('keep the newer score, whichever side it is on', async () => {
    await copy([entry(6, 100)]);
    await copy([entry(8, 200)]);
    expect(await rating()).toBe(8);
    await copy([entry(3, 150)]);
    expect(await rating()).toBe(8);
  });

  it('do not bring back a title the other one removed', async () => {
    await copy([entry(6, 100)]);
    await copy([], [{ mediaId: BOOK.id, at: 200 }]);
    expect(await rating()).toBeUndefined();
    await copy([entry(6, 100)]);
    expect(await rating()).toBeUndefined();
  });

  it('keep a title that was scored again after it was removed', async () => {
    await copy([entry(9, 300)]);
    await copy([], [{ mediaId: BOOK.id, at: 200 }]);
    expect(await rating()).toBe(9);
  });

  it('bring it back when the owner picks the file themself', async () => {
    await copy([], [{ mediaId: BOOK.id, at: 200 }]);
    await importLibraryData({ schemaVersion: 2, media: [BOOK], library: [entry(6, 100)] }, { bringBack: true });
    expect(await rating()).toBe(6);
  });
});

describe('the samples', () => {
  beforeEach(async () => {
    const db = await getDb();
    for (const store of db.objectStoreNames) await db.clear(store);
  });

  it('fill a new shelf once, stay out of backups, and leave when asked', async () => {
    await offerSamplesOnce();
    const db = await getDb();
    expect(await db.count('library')).toBeGreaterThan(20);
    expect((await exportLibraryData()).library).toEqual([]);

    await clearSamples();
    expect(await db.count('library')).toBe(0);
    await offerSamplesOnce();
    expect(await db.count('library')).toBe(0);
  });

  it('lose the ones no longer offered, but never one the owner made their own', async () => {
    const db = await getDb();
    const old = { mediaId: 'seed_mi_fallout', status: 'to-watch' as const, addedAt: 1, updatedAt: 1 };
    await db.put('library', { ...old, sample: true });
    await retireSamples();
    expect(await db.count('library')).toBe(0);
    await db.put('library', old);
    await retireSamples();
    expect(await db.count('library')).toBe(1);
  });

  it('bring books to an older shelf once, and only while its other samples are still up', async () => {
    const db = await getDb();
    const books = async () => (await db.getAll('media')).filter(({ type }) => type === 'book').length;
    await chrome.storage.local.remove('subsume_book_samples_offered');
    await offerBooksOnce();
    expect(await books()).toBe(0);

    await chrome.storage.local.remove('subsume_book_samples_offered');
    await db.put('library', { mediaId: 'seed_mi_parasite', status: 'to-watch', addedAt: 1, updatedAt: 1, sample: true });
    await offerBooksOnce();
    expect(await books()).toBeGreaterThan(5);
    await clearSamples();
    await offerBooksOnce();
    expect(await db.count('library')).toBe(0);
  });

  it('never take away one the owner has written about', async () => {
    await offerSamplesOnce();
    const [{ sample: _sample, ...touched }] = await getAllLibraryItems();
    await putLibraryItem({ ...touched, userRating: 9 });
    await clearSamples();
    expect(await getAllLibraryItems()).toHaveLength(1);
  });
});
