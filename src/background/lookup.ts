/** Finds a title and fills in what is missing about it. Each source is allowed to fail. */
import { isValidIsbn } from '@/shared/isbn';
import { catalogWorkToMediaItem } from '@/shared/compatibility';
import type { MediaItem, MediaType, SpottedTitle } from '@/shared/types';
import { mergeMediaItems } from './mediaMerge';
import { resolveOpenLibraryIsbn, searchOpenLibrary } from './openLibrary';
import {
  findMediaByTitle,
  getAllLibraryItems,
  getMediaItem,
  getPreferences,
  putMediaItem,
  searchMediaByQuery,
} from './storage';
import { completeBookRecord } from './bookRecord';
import { addReadingPlaces } from './reading';
import { enrichMediaWithOmdbRatings, enrichMediaWithStreaming, searchTitles } from './tmdb';
import { searchTvMazeMulti } from './tvmaze';
import { addWikidataFacts, findPoster, sameWork, searchWikipedia } from './wiki';

const orNone = <T>(promise: Promise<T[]>): Promise<T[]> => promise.catch(() => []);

async function searchBooks(query: string): Promise<MediaItem[]> {
  const hits = await searchOpenLibrary({ query, limit: 6 });
  return hits.map(({ work }) => ({ ...catalogWorkToMediaItem(work), type: 'book' }));
}

const isSame = (a: MediaItem, b: MediaItem) =>
  a.id === b.id || (a.type === b.type && sameWork({ title: a.canonicalTitle, year: a.year }, b));

/** One row per work. The first to name it wins, and borrows a poster from the rest. */
export function mergeResults(lists: MediaItem[][]): MediaItem[] {
  const merged: MediaItem[] = [];
  // Taking turns keeps one busy source from pushing the others off the list.
  for (let i = 0; i < Math.max(0, ...lists.map((list) => list.length)); i++) {
    for (const item of lists.flatMap((list) => list[i] ?? [])) {
      const at = merged.findIndex((other) => isSame(other, item));
      if (at === -1) merged.push(item);
      else if (!merged[at].posterUrl) merged[at] = { ...merged[at], posterUrl: item.posterUrl };
    }
  }
  return merged;
}

/** How close a title is to what was typed. Lower is closer. */
function distance(item: MediaItem, query: string): number {
  const title = item.canonicalTitle.toLowerCase();
  const wanted = query.toLowerCase();
  if (title === wanted) return 0;
  if (title.startsWith(wanted)) return 1;
  return title.includes(wanted) ? 2 : 3;
}

export async function searchEverywhere(query: string): Promise<MediaItem[]> {
  const wanted = query.trim();
  if (wanted.length < 2) return [];
  const { tmdbApiKey } = await getPreferences();
  const [mine, library, screen, series, books] = await Promise.all([
    searchMediaByQuery(wanted, undefined, 8),
    getAllLibraryItems(),
    orNone(tmdbApiKey ? searchTitles(wanted) : searchWikipedia(`${wanted} film`)),
    orNone(tmdbApiKey ? Promise.resolve([]) : searchTvMazeMulti(wanted)),
    orNone(searchBooks(wanted)),
  ]);
  const kept = new Set(library.map(({ mediaId }) => mediaId));
  const own = mine.filter(({ id }) => kept.has(id));
  const found = mergeResults([screen, series, books]).filter((item) => !own.some((o) => isSame(o, item)));
  return [...own, ...found.sort((a, b) => distance(a, wanted) - distance(b, wanted))].slice(0, 14);
}

/** The one work a page or the AI is talking about, or null rather than a guess. */
export async function resolveTitle({ title, year, type, isbn, author }: SpottedTitle): Promise<MediaItem | null> {
  if (isbn && isValidIsbn(isbn)) {
    const byIsbn = await resolveOpenLibraryIsbn(isbn).catch(() => null);
    if (byIsbn?.work) return { ...catalogWorkToMediaItem(byIsbn.work), type: 'book' };
  }

  const known = await findMediaByTitle(title, year);
  if (known && (!type || known.type === type)) return known;

  const { tmdbApiKey } = await getPreferences();
  const pick = (found: MediaItem[]) => found.find((item) => sameWork({ title, year }, item));
  const screen = async (kind?: MediaType) =>
    (tmdbApiKey ? pick(await orNone(searchTitles(title, kind, year))) : undefined) ??
    pick(await orNone(searchWikipedia(year ? `${title} ${year}` : title, kind)));

  if (type === 'book') {
    const books = await orNone(searchBooks(author ? `${title} ${author}` : title));
    const surname = author?.split(' ').pop()!.toLowerCase();
    const theirs = surname ? books.filter(({ authors }) => authors?.some((name) => name.toLowerCase().includes(surname))) : books;
    // Open Library often leaves the subtitle off, so "Sapiens" answers to its full name.
    const [short] = title.split(':');
    return pick(theirs) ?? theirs.find((item) => sameWork({ title: short, year }, item)) ?? null;
  }
  if (type === 'tv') return pick(await orNone(searchTvMazeMulti(title))) ?? (await screen('tv')) ?? null;
  const found = (await screen(type)) ?? (type && !year ? undefined : pick(await orNone(searchTvMazeMulti(title))));
  // With the year to go by, a site that calls a documentary series a film can be put right.
  return found ?? (type && year ? await screen() : undefined) ?? null;
}

const FRESH_FOR = 30 * 24 * 60 * 60 * 1000;

/** Credits, public scores, a poster and where to watch, looked up at most once a month. */
export async function enrich(item: MediaItem): Promise<MediaItem> {
  if (item.enrichedAt && item.places && Date.now() - item.enrichedAt < FRESH_FOR) return item;
  let out = await completeBookRecord(item).catch(() => item);
  const attempt = async (step: (current: MediaItem) => Promise<MediaItem>) => {
    out = await step(out).catch(() => out);
  };
  const { tmdbApiKey, omdbApiKey } = await getPreferences();
  await attempt(async (current) => (await addWikidataFacts([current]))[0]);
  if (omdbApiKey) await attempt(enrichMediaWithOmdbRatings);
  if (tmdbApiKey) await attempt((current) => enrichMediaWithStreaming(current));
  if (out.type === 'book') await attempt(addReadingPlaces);
  if (!out.posterUrl) await attempt(async (current) => ({ ...current, posterUrl: await findPoster(current) }));
  return { ...out, places: out.places ?? [], enrichedAt: Date.now() };
}

/** Looks a kept title up again without losing anything already known about it. */
export async function enrichStored(mediaId: string): Promise<MediaItem | null> {
  const stored = await getMediaItem(mediaId);
  if (!stored) return null;
  const full = await enrich(stored);
  if (full !== stored) await putMediaItem(full);
  return full;
}

export async function store(item: MediaItem): Promise<MediaItem> {
  const stored = await getMediaItem(item.id);
  const media = stored ? mergeMediaItems(item, stored) : item;
  await putMediaItem(media);
  return media;
}
