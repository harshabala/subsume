/**
 * Titles, archive entries and people are each kept twice: in the original stores (media, library,
 * people), which the pages read, and in the multi-medium catalogue (works, relationships,
 * creators), which editions, experiences and reflections hang from.
 *
 * Every write to an original store goes through here, so both copies change in one transaction
 * and what only the catalogue knows is never lost.
 */
import {
  libraryItemToExperience,
  libraryItemToReflections,
  libraryItemToRelationship,
  mediaItemToCatalogWork,
  mediaTypeToMedium,
  personItemToCreator,
} from '@/shared/compatibility';
import type { BookWorkDetails, CatalogWork, SourceProvenance } from '@/shared/catalogTypes';
import type { LibraryItem, MediaItem, PersonItem } from '@/shared/types';
import type { StoreName, WriteTx } from './schema';

export const MEDIA_STORES: StoreName[] = ['media', 'works'];
export const LIBRARY_STORES: StoreName[] = [
  'library',
  'relationships',
  'media',
  'reflections',
  'experiences',
];
export const PEOPLE_STORES: StoreName[] = ['people', 'creators'];

export async function writeMedia(tx: WriteTx, item: MediaItem): Promise<void> {
  await tx.objectStore('media').put(item);
  const works = tx.objectStore('works');
  const work = mediaItemToCatalogWork(item);
  const existing = await works.get(item.id);
  await works.put(existing ? mergeWork(work, existing) : work);
}

export async function writeLibrary(tx: WriteTx, item: LibraryItem): Promise<void> {
  await tx.objectStore('library').put(item);
  const relationships = tx.objectStore('relationships');
  const mapped = libraryItemToRelationship(item);
  const existing = await relationships.get(item.mediaId);
  await relationships.put({
    ...mapped,
    preferredEditionId: item.preferredEditionId ?? existing?.preferredEditionId,
    currentExperienceId: existing?.currentExperienceId,
    ratingHistory: item.ratingHistory ?? existing?.ratingHistory,
    latestReflectionExcerpt: existing?.latestReflectionExcerpt ?? mapped.latestReflectionExcerpt,
  });
  await startHistory(tx, item);
}

export async function writePerson(tx: WriteTx, person: PersonItem): Promise<void> {
  await tx.objectStore('people').put(person);
  await tx.objectStore('creators').put(personItemToCreator(person));
}

/** An entry's notes and status become its first reflection and experience, if it has none. */
async function startHistory(tx: WriteTx, item: LibraryItem): Promise<void> {
  const reflections = tx.objectStore('reflections');
  if ((await reflections.index('by-work').count(item.mediaId)) === 0) {
    for (const reflection of libraryItemToReflections(item)) await reflections.put(reflection);
  }

  const experiences = tx.objectStore('experiences');
  if ((await experiences.index('by-work').count(item.mediaId)) === 0) {
    const media = await tx.objectStore('media').get(item.mediaId);
    const experience = libraryItemToExperience(
      item,
      media ? mediaTypeToMedium(media.type) : 'movie',
    );
    if (experience) await experiences.put(experience);
  }
}

/**
 * Whether dual-write conversion produced an empty/shallow bookDetails payload.
 * Sparse MediaItem puts often omit authors and never carry series/subjects.
 */
function isShallowBookDetails(bd?: BookWorkDetails): boolean {
  if (!bd) return true;
  const noAuthors = !bd.authors || bd.authors.length === 0;
  const noExtra =
    !bd.series &&
    !(bd.primarySubjects && bd.primarySubjects.length > 0) &&
    !(bd.adaptationWorkIds && bd.adaptationWorkIds.length > 0) &&
    !bd.defaultEditionId;
  return noAuthors && noExtra;
}

/**
 * mediaItemToCatalogWork stamps a single generic provenance row; treat that as shallow
 * so enrichment from Open Library / Google Books is not wiped on every putMediaItem.
 */
function isShallowSourceProvenance(p: SourceProvenance[]): boolean {
  if (p.length === 0) return true;
  if (p.length === 1) {
    const fields = p[0]?.fields ?? [];
    return fields.length <= 3;
  }
  return false;
}

function mergeBookDetails(
  incoming?: BookWorkDetails,
  existing?: BookWorkDetails,
): BookWorkDetails | undefined {
  if (isShallowBookDetails(incoming)) return existing ?? incoming;
  if (isShallowBookDetails(existing)) return incoming;
  return {
    authors: incoming!.authors.length > 0 ? incoming!.authors : existing!.authors,
    firstPublishedYear: incoming!.firstPublishedYear ?? existing!.firstPublishedYear,
    series: incoming!.series ?? existing!.series,
    primarySubjects:
      (incoming!.primarySubjects?.length ?? 0) > 0
        ? incoming!.primarySubjects
        : existing!.primarySubjects,
    adaptationWorkIds:
      (incoming!.adaptationWorkIds?.length ?? 0) > 0
        ? incoming!.adaptationWorkIds
        : existing!.adaptationWorkIds,
    defaultEditionId: incoming!.defaultEditionId ?? existing!.defaultEditionId,
  };
}

/**
 * Merge a MediaItem→CatalogWork conversion into an existing work so dual-write
 * does not wipe createdAt, creatorCredits, bookDetails, or sourceProvenance.
 */
function mergeWork(incoming: CatalogWork, existing: CatalogWork): CatalogWork {
  const provenance =
    existing.sourceProvenance.length > 0 && isShallowSourceProvenance(incoming.sourceProvenance)
      ? existing.sourceProvenance
      : incoming.sourceProvenance.length > 0
        ? incoming.sourceProvenance
        : existing.sourceProvenance;

  return {
    ...incoming,
    createdAt: existing.createdAt,
    creatorCredits:
      incoming.creatorCredits.length > 0 ? incoming.creatorCredits : existing.creatorCredits,
    bookDetails: mergeBookDetails(incoming.bookDetails, existing.bookDetails),
    sourceProvenance: provenance,
    lastEnrichedAt: existing.lastEnrichedAt ?? incoming.lastEnrichedAt,
  };
}
