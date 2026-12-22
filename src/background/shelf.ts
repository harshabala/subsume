/** What the shelf shows: everything the owner has, and a few things they have not. */
import type { LibraryMediaPair, MediaItem, Pick, Picks, Shelf, ShelfItem } from '@/shared/types';
import { AiError, suggest } from './ai';
import { broadcast } from './broadcast';
import { logger } from '@/shared/logger';
import { enrichStored, resolveTitle } from './lookup';
import { getAllLibraryItems, getAllMediaMap, getPreferences, putMediaItems } from './storage';
import { predict, rank, readTaste } from './taste';
import { getTraktTrending } from './trakt';
import { addWikidataFacts, moreFromMakersOf, originalsOf, sameWork, worksByImdb } from './wiki';

export async function readJournal(): Promise<LibraryMediaPair[]> {
  const library = await getAllLibraryItems();
  const media = await getAllMediaMap(library.map(({ mediaId }) => mediaId));
  return library.flatMap((item) => (media[item.mediaId] ? [{ library: item, media: media[item.mediaId] }] : []));
}

const isSeen = ({ library }: LibraryMediaPair) =>
  library.status === 'watched' || library.status === 'abandoned';

export async function getShelf(): Promise<Shelf> {
  const journal = await readJournal();
  const taste = readTaste(journal);
  const items: ShelfItem[] = journal.map((pair) => ({ ...pair, taste: predict(pair.media, taste) }));
  const unseen = rank(items.filter((item) => !isSeen(item)));
  void fillGaps(journal);
  return {
    next: [
      ...unseen.filter(({ library }) => library.status === 'watching'),
      ...unseen.filter(({ library }) => library.status !== 'watching'),
    ],
    seen: items.filter(isSeen).sort((a, b) => seenAt(b) - seenAt(a)),
    rated: taste.rated,
    samples: journal.filter(({ library }) => library.sample).length,
  };
}

const seenAt = ({ library }: LibraryMediaPair) => library.contemplatedAt ?? library.updatedAt;

const tried = new Set<string>();
const FILL_AT_ONCE = 36;

/** Films and series with a poster need one request between them. The rest are looked up in turn. */
async function fillIn(thin: MediaItem[]): Promise<void> {
  const { tmdbApiKey, omdbApiKey } = await getPreferences();
  const isSimple = ({ type, posterUrl }: MediaItem) =>
    !tmdbApiKey && !omdbApiKey && type !== 'book' && Boolean(posterUrl);
  const full = await addWikidataFacts(thin.filter(isSimple));
  await putMediaItems(full.map((media) => ({ ...media, places: media.places ?? [], enrichedAt: Date.now() })));
  for (const media of thin.filter((item) => !isSimple(item))) await enrichStored(media.id);
}

/** Finds posters and credits for titles that came without them, once per start. */
async function fillGaps(journal: LibraryMediaPair[]): Promise<void> {
  const thin = journal
    .map(({ media }) => media)
    .filter(({ id, enrichedAt, places }) => !(enrichedAt && places) && !tried.has(id))
    .slice(0, FILL_AT_ONCE);
  if (thin.length === 0) return;
  for (const { id } of thin) tried.add(id);
  try {
    await fillIn(thin);
    broadcast({ type: 'SHELF_CHANGED' });
  } catch (err) {
    logger.warn('[Subsume] Could not fill in some titles:', err);
  }
}

// ─── New to you ──────────────────────────────────────────────────────

const PICKS_KEY = 'subsume_picks';
/** Goes up when the way picks are made changes, so that old ones are not kept. */
const PICKS_VERSION = 3;
const DISMISSED_KEY = 'subsume_dismissed';
const PICKS_LAST = 24 * 60 * 60 * 1000;
const MAX_PICKS = 36;

interface StoredPicks extends Picks {
  at: number;
  /** Which ratings these were made from. */
  basis: string;
}

async function dismissed(): Promise<string[]> {
  const stored = await chrome.storage.local.get(DISMISSED_KEY);
  return (stored[DISMISSED_KEY] as string[] | undefined) ?? [];
}

export async function dismissPick(mediaId: string): Promise<void> {
  const all = new Set(await dismissed()).add(mediaId);
  await chrome.storage.local.set({ [DISMISSED_KEY]: [...all].slice(-500) });
}

/** Other work by the people behind the owner's favourites, then what is on everywhere. */
async function fromTaste(journal: LibraryMediaPair[]): Promise<MediaItem[]> {
  const loved = journal
    .filter(({ library }) => (library.userRating ?? 0) >= 8)
    .sort((a, b) => b.library.userRating! - a.library.userRating!)
    .map(({ media }) => media);
  const isBook = ({ type }: MediaItem) => type === 'book';
  const trending = async () => {
    const lists = await Promise.all([getTraktTrending('movie', 12), getTraktTrending('tv', 8)]);
    return worksByImdb(lists.flat().flatMap(({ imdb }) => imdb ?? []));
  };
  const [known, books, current] = await Promise.all([
    moreFromMakersOf(loved.filter((item) => !isBook(item)).slice(0, 8)),
    moreFromMakersOf(loved.filter(isBook).slice(0, 8)),
    trending(),
  ]);
  const screen = await originalsOf([...known.slice(0, 28), ...current.slice(0, 12)]);
  return addWikidataFacts([...screen, ...books.filter(isBook).slice(0, 14)]);
}

export async function getPicks(fresh = false): Promise<Picks> {
  const [prefs, journal, hidden] = await Promise.all([getPreferences(), readJournal(), dismissed()]);
  const isNew = (media: MediaItem) =>
    !hidden.includes(media.id) &&
    !journal.some(
      ({ media: mine }) =>
        mine.id === media.id || sameWork({ title: media.canonicalTitle, year: media.year }, mine),
    );

  const wantsAi = Boolean(prefs.llmApiKey);
  const basis = `${PICKS_VERSION}:${wantsAi}:${journal.map(({ library: l }) => `${l.mediaId}${l.userRating ?? ''}`).join()}`;
  const stored = (await chrome.storage.local.get(PICKS_KEY))[PICKS_KEY] as StoredPicks | undefined;
  const isFresh = stored && Date.now() - stored.at < PICKS_LAST && (stored.basis === basis || wantsAi);
  if (!fresh && stored && isFresh) return { ...stored, items: stored.items.filter(({ media }) => isNew(media)) };

  const picks = await makePicks(journal, wantsAi, hidden);
  picks.items = picks.items
    .filter(({ media }, at, all) => isNew(media) && all.findIndex((p) => p.media.id === media.id) === at)
    .slice(0, MAX_PICKS);
  if (picks.items.length > 0) {
    await chrome.storage.local.set({ [PICKS_KEY]: { ...picks, at: Date.now(), basis } satisfies StoredPicks });
  }
  return picks;
}

async function makePicks(journal: LibraryMediaPair[], wantsAi: boolean, hidden: string[]): Promise<Picks> {
  const taste = readTaste(journal);
  let problem: string | undefined;
  if (wantsAi) {
    try {
      const items = await fromAi(journal, hidden);
      if (items.length > 0) return { items, from: 'ai' };
      problem = 'The AI suggested nothing Subsume could find.';
    } catch (err) {
      problem = err instanceof AiError ? err.message : 'The AI could not be reached.';
      logger.warn('[Subsume] AI picks failed:', err);
    }
  }
  const found = await fromTaste(journal);
  const items = rank(
    found.filter(({ posterUrl }) => posterUrl).map((media) => ({ media, taste: predict(media, taste) })),
  );
  return { items, from: 'taste', problem };
}

async function fromAi(journal: LibraryMediaPair[], hidden: string[]): Promise<Pick[]> {
  const prefs = await getPreferences();
  const taste = readTaste(journal);
  const own = journal.filter(({ library }) => !library.sample);
  const hiddenTitles = Object.values(await getAllMediaMap(hidden)).map(({ canonicalTitle }) => canonicalTitle);
  const suggestions = await suggest(prefs, own.length > 0 ? own : journal, hiddenTitles);
  const found = await Promise.all(
    suggestions.map(async (suggestion) => ({
      why: suggestion.why,
      media: await resolveTitle(suggestion).catch(() => null),
    })),
  );
  const real = found.flatMap(({ media, why }) => (media ? [{ media, why }] : []));
  const full = await addWikidataFacts(real.map(({ media }) => media));
  return full.map((media, i) => ({ media, taste: { ...predict(media, taste), reason: real[i].why } }));
}
