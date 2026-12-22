import type { Creator } from '@/shared/catalogTypes';
import type { PersonItem } from '@/shared/types';
import { getDb, write } from './connection';
import { PEOPLE_STORES, writePerson } from './mirror';

export async function getAllPeople(): Promise<PersonItem[]> {
  const db = await getDb();
  const items = await db.getAllFromIndex('people', 'by-followed');
  return items.reverse(); // Newest followed first
}

export async function getPersonById(id: string): Promise<PersonItem | undefined> {
  const db = await getDb();
  return db.get('people', id);
}

export async function savePerson(person: PersonItem): Promise<void> {
  await write(PEOPLE_STORES, (tx) => writePerson(tx, person));
}

export async function deletePerson(id: string): Promise<void> {
  await write(PEOPLE_STORES, async (tx) => {
    await tx.objectStore('people').delete(id);
    // Creators carry the provider in their id; older rows may not.
    await tx.objectStore('creators').delete(id);
    await tx.objectStore('creators').delete(`tmdb_person_${id}`);
  });
}

export async function updatePersonSync(id: string, filmographyIds: string[]): Promise<void> {
  await write(PEOPLE_STORES, async (tx) => {
    const person = await tx.objectStore('people').get(id);
    if (person) await writePerson(tx, { ...person, filmographyIds, lastSyncedAt: Date.now() });
  });
}

export async function putCreator(creator: Creator): Promise<void> {
  const db = await getDb();
  await db.put('creators', creator);
}

export async function getAllCreators(): Promise<Creator[]> {
  const db = await getDb();
  return db.getAll('creators');
}
