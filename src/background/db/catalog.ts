import type {
  ArchivePair,
  BookEdition,
  CatalogWork,
  Experience,
  LibraryRelationship,
  Reflection,
  WorkRelation,
} from '@/shared/catalogTypes';
import { getDb } from './connection';

export async function putWork(work: CatalogWork): Promise<void> {
  const db = await getDb();
  await db.put('works', work);
}

export async function getWork(id: string): Promise<CatalogWork | undefined> {
  const db = await getDb();
  return db.get('works', id);
}

export async function getAllWorks(): Promise<CatalogWork[]> {
  const db = await getDb();
  return db.getAll('works');
}

export async function putRelationship(rel: LibraryRelationship): Promise<void> {
  const db = await getDb();
  await db.put('relationships', rel);
}

export async function getRelationship(workId: string): Promise<LibraryRelationship | undefined> {
  const db = await getDb();
  return db.get('relationships', workId);
}

export async function getAllRelationships(): Promise<LibraryRelationship[]> {
  const db = await getDb();
  return db.getAll('relationships');
}

export async function putEdition(edition: BookEdition): Promise<void> {
  const db = await getDb();
  await db.put('book_editions', edition);
}

export async function getEditionsForWork(workId: string): Promise<BookEdition[]> {
  const db = await getDb();
  return db.getAllFromIndex('book_editions', 'by-work', workId);
}

export async function putReflection(reflection: Reflection): Promise<void> {
  const db = await getDb();
  await db.put('reflections', reflection);
}

export async function getReflectionsForWork(workId: string): Promise<Reflection[]> {
  const db = await getDb();
  return db.getAllFromIndex('reflections', 'by-work', workId);
}

export async function putExperience(experience: Experience): Promise<void> {
  const db = await getDb();
  await db.put('experiences', experience);
}

export async function getExperience(id: string): Promise<Experience | undefined> {
  const db = await getDb();
  return db.get('experiences', id);
}

export async function getExperiencesForWork(workId: string): Promise<Experience[]> {
  const db = await getDb();
  return db.getAllFromIndex('experiences', 'by-work', workId);
}

export async function putWorkRelation(rel: WorkRelation): Promise<void> {
  const db = await getDb();
  await db.put('work_relations', rel);
}

/** Relations where this work is either the source (from) or target (to). */
export async function getWorkRelationsForWork(workId: string): Promise<WorkRelation[]> {
  const db = await getDb();
  const from = await db.getAllFromIndex('work_relations', 'by-from', workId);
  const to = await db.getAllFromIndex('work_relations', 'by-to', workId);
  const byId = new Map<string, WorkRelation>();
  for (const rel of from) byId.set(rel.id, rel);
  for (const rel of to) byId.set(rel.id, rel);
  return Array.from(byId.values());
}

export async function deleteWorkRelation(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('work_relations', id);
}

/** Resolve a possibly-legacy id through id_redirects; returns the input if no redirect. */
export async function resolveCanonicalId(oldId: string): Promise<string> {
  const db = await getDb();
  const redirect = await db.get('id_redirects', oldId);
  return redirect?.canonicalId ?? oldId;
}

/** Join relationships with their catalog works (and preferred edition when set). */
export async function getArchivePairs(): Promise<ArchivePair[]> {
  const db = await getDb();
  const relationships = await db.getAll('relationships');
  const pairs: ArchivePair[] = [];

  for (const relationship of relationships) {
    const work = await db.get('works', relationship.workId);
    if (!work) continue;

    let preferredEdition: BookEdition | undefined;
    if (relationship.preferredEditionId) {
      preferredEdition = await db.get('book_editions', relationship.preferredEditionId);
    }

    pairs.push({ relationship, work, preferredEdition });
  }

  return pairs;
}
