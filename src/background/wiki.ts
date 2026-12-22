/** Films, series and books from Wikipedia and Wikidata. No key, no account. */
import { SERVICES } from '@/shared/places';
import type { Credits, MediaItem, MediaRating, MediaType, Place } from '@/shared/types';
import { fetchWithRetry } from './tmdb';

const WIKIPEDIA = 'https://en.wikipedia.org/w/api.php';
const WIKIDATA = 'https://query.wikidata.org/sparql';
const CACHE_MAX = 200;
const POSTER_WIDTH = 500;

const cache = new Map<string, unknown>();

async function getJson<T>(url: string, headers?: Record<string, string>): Promise<T | null> {
  if (cache.has(url)) return cache.get(url) as T;
  try {
    const res = await fetchWithRetry(url, 2, 500, headers ? { headers } : undefined);
    if (!res.ok) return null;
    const data = (await res.json()) as T;
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
    cache.set(url, data);
    return data;
  } catch {
    return null;
  }
}

export interface WikiPage {
  title: string;
  index?: number;
  description?: string;
  extract?: string;
  thumbnail?: { source: string };
  pageprops?: { wikibase_item?: string };
}

const KINDS: [RegExp, MediaType][] = [
  [/\b(?:television|TV|web|streaming|anime) (?:mini-?)?series\b|\bminiseries\b|\bdocuseries\b|\bsitcom\b|\btelevision (?:show|program(?:me)?|serial)\b|\blimited series\b/i, 'tv'],
  [/\b(?:film|movie|documentary|television special|stand-up special)\b/i, 'movie'],
  [/\b(?:novel|novella|book|memoir|(?:auto)?biography|short story collection|essay collection|manga)\b/i, 'book'],
];
/** Pages about films that are not one film. */
const NOT_A_WORK = /^(?:list of|lists of)\b|\b(?:film series|franchise|actor|actress|director|filmmaker|soundtrack|company|festival|award|character|episode|screenwriter|producer|studio)\b/i;

/** "( transl. Hero)", what is left of a gloss once its markup is gone. */
const TRANSLATED = /\s*\(\s*(?:transl|trans|lit)\b[^()]*\)/g;

/** The work a Wikipedia page is about, or null when it is about something else. */
export function workFromPage(page: WikiPage): MediaItem | null {
  const about = page.description ?? '';
  const id = page.pageprops?.wikibase_item;
  if (!id || NOT_A_WORK.test(about) || NOT_A_WORK.test(page.title)) return null;
  const type = KINDS.find(([pattern]) => pattern.test(about))?.[1];
  if (!type) return null;

  const year = `${page.title} ${about}`.match(/\b(1[89]\d{2}|20\d{2})\b/)?.[1] ?? page.extract?.match(/\bis an? (\d{4})\b/)?.[1];
  const maker = about.match(/\b(?:by|directed by) ([^,(]+?)$/)?.[1]?.split(/ and |, /);
  return {
    id: `wiki_${id}`,
    canonicalTitle: page.title.replace(/\s*\([^)]*\)$/, ''),
    type,
    year: year ? Number(year) : null,
    genres: /\bdocumentary|docuseries\b/i.test(about) ? ['Documentary'] : [],
    ratings: [],
    providers: [
      {
        provider: 'other',
        externalId: id,
        url: pageUrl(page.title),
      },
    ],
    posterUrl: page.thumbnail?.source.split('?')[0] ?? '',
    overview: (page.extract ?? '').replace(TRANSLATED, ''),
    ...(maker && type !== 'book' ? { credits: { directors: maker } } : {}),
    ...(maker && type === 'book' ? { authors: maker } : {}),
  };
}

const pageUrl = (title: string) => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;

const WORD: Record<MediaType, string> = { movie: 'film', tv: 'TV series', book: 'novel' };

const PAGE_FIELDS = {
  action: 'query',
  format: 'json',
  formatversion: '2',
  origin: '*',
  redirects: '1',
  prop: 'pageimages|description|extracts|pageprops',
  piprop: 'thumbnail',
  pithumbsize: String(POSTER_WIDTH),
  pilicense: 'any', // Posters are fair use, which the default leaves out.
  exintro: '1',
  explaintext: '1',
  exsentences: '3',
  exlimit: 'max',
  ppprop: 'wikibase_item',
};

async function worksOn(params: Record<string, string>): Promise<MediaItem[]> {
  const query = new URLSearchParams({ ...PAGE_FIELDS, ...params });
  const data = await getJson<{ query?: { pages?: WikiPage[] } }>(`${WIKIPEDIA}?${query}`);
  return [...(data?.query?.pages ?? [])]
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .flatMap((page) => workFromPage(page) ?? []);
}

export async function searchWikipedia(query: string, type?: MediaType, limit = 8): Promise<MediaItem[]> {
  const found = await worksOn({
    generator: 'search',
    gsrsearch: type ? `${query} ${WORD[type]}` : query,
    gsrlimit: String(limit),
  });
  return found.filter((item) => !type || item.type === type);
}

/** Wikipedia hands out the text of at most 20 pages at a time. */
const PAGES_AT_ONCE = 20;

export async function worksByPage(titles: string[]): Promise<MediaItem[]> {
  const batches: string[][] = [];
  for (let i = 0; i < titles.length; i += PAGES_AT_ONCE) batches.push(titles.slice(i, i + PAGES_AT_ONCE));
  const found = await Promise.all(batches.map((batch) => worksOn({ titles: batch.join('|') })));
  return found.flat();
}

const plain = (title: string) => title.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export const sameWork = (a: { title: string; year?: number | null }, b: MediaItem): boolean =>
  plain(a.title) === plain(b.canonicalTitle) &&
  (!a.year || !b.year || Math.abs(a.year - b.year) <= 1);

/** A poster for a title that has none. */
export async function findPoster(item: Pick<MediaItem, 'canonicalTitle' | 'year' | 'type'>): Promise<string> {
  const { canonicalTitle: title, year, type } = item;
  const found = await searchWikipedia(`${title}${year ? ` ${year}` : ''}`, type, 5);
  return found.find((hit) => hit.posterUrl && sameWork({ title, year }, hit))?.posterUrl ?? '';
}

// ─── Who made it, and what the crowd thought ─────────────────────────

const PROPERTY: Record<string, string> = {
  directors: 'P57',
  writers: 'P58',
  cast: 'P161',
  composers: 'P86',
  camera: 'P344',
  creators: 'P170',
  authors: 'P50',
  genres: 'P136',
  runtime: 'P2047',
  imdb: 'P345',
};
const IMDB = 'Q37312';
const METACRITIC = 'Q150248';
const TOMATOMETER = 'Q108403393';

export interface Fact {
  kind: string;
  value: string;
  site?: string;
  method?: string;
}

/** Reads "8.1/10", "94%" and "82/100"; null for grades and words. */
function toRating({ value, site, method }: Fact): MediaRating | null {
  const number = Number.parseFloat(value.replace(',', '.'));
  if (!Number.isFinite(number)) return null;
  if (site === IMDB && /\/\s*10$/.test(value)) return { provider: 'imdb', score: number };
  if (method === TOMATOMETER && value.includes('%')) return { provider: 'rt', score: number };
  if (site === METACRITIC && /\/\s*100$/.test(value)) return { provider: 'metacritic', score: number };
  return null;
}

const GENRE_SUFFIX = /\s*(?:film|television series|TV series|series|fiction|novel|literature)$/i;
const titleCase = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const unresolved = /^Q\d+$/;

export function applyFacts(item: MediaItem, facts: Fact[]): MediaItem {
  const all = (kind: string) => [
    ...new Set(facts.filter((f) => f.kind === kind && !unresolved.test(f.value)).map((f) => f.value)),
  ];
  const found: Credits = {
    directors: all('directors').length ? all('directors') : all('creators'),
    writers: all('writers'),
    cast: all('cast').slice(0, 12),
    composers: all('composers'),
    camera: all('camera'),
  };
  const credits: Credits = { ...item.credits };
  for (const role of Object.keys(found) as (keyof Credits)[]) {
    if (found[role]?.length) credits[role] = found[role];
  }

  const ratings = [...item.ratings];
  for (const fact of facts.filter((f) => f.kind === 'score')) {
    const rating = toRating(fact);
    if (rating && !ratings.some((r) => r.provider === rating.provider)) ratings.push(rating);
  }

  const places: Place[] = [];
  for (const [property, { name, page }] of Object.entries(SERVICES)) {
    const [id] = all(property);
    if (id && !places.some((place) => place.name === name)) places.push({ name, how: 'watch', url: page + id });
  }

  const genres = all('genres').map((genre) => titleCase(genre.replace(GENRE_SUFFIX, '')));
  const imdb = all('imdb')[0];
  const runtime = Number(all('runtime')[0]);
  return {
    ...item,
    credits,
    ratings,
    ...(item.type !== 'book' && { places }),
    genres: item.genres.length > 0 ? item.genres : [...new Set(genres)].slice(0, 4),
    authors: item.authors?.length || item.type !== 'book' ? item.authors : all('authors'),
    runtimeMinutes: item.runtimeMinutes ?? (runtime > 0 && item.type === 'movie' ? Math.round(runtime) : undefined),
    providers:
      imdb && !item.providers.some((p) => p.provider === 'imdb')
        ? [...item.providers, { provider: 'imdb', externalId: imdb, url: `https://www.imdb.com/title/${imdb}/` }]
        : item.providers,
  };
}

async function ask(query: string): Promise<Record<string, string | undefined>[]> {
  const data = await getJson<{ results: { bindings: Record<string, { value: string }>[] } }>(
    `${WIKIDATA}?format=json&query=${encodeURIComponent(query)}`,
    { Accept: 'application/sparql-results+json' },
  );
  return (data?.results.bindings ?? []).map((row) =>
    Object.fromEntries(Object.entries(row).map(([name, { value }]) => [name, value])),
  );
}

interface Identity {
  /** Wikidata property holding the id, or null when the id is Wikidata's own. */
  property: string | null;
  value: string;
}

/** An id that names this exact work, never a similar title. */
export function identityOf(item: MediaItem): Identity | null {
  const wiki = item.id.match(/^wiki_(Q\d+)$/)?.[1];
  if (wiki) return { property: null, value: wiki };
  const openLibrary = item.id.match(/^openlibrary_work_(OL\d+W)$/)?.[1];
  if (openLibrary) return { property: 'P648', value: openLibrary };
  const external = (provider: string) => item.providers.find((p) => p.provider === provider)?.externalId ?? '';
  if (/^tt\d+$/.test(external('imdb'))) return { property: 'P345', value: external('imdb') };
  if (/^\d+$/.test(external('tmdb')) && item.type !== 'book') {
    return { property: item.type === 'tv' ? 'P4983' : 'P4947', value: external('tmdb') };
  }
  return null;
}

/** Binds ?id to our id for a work and ?f to the work. */
function theseWorks(items: MediaItem[]): string {
  const known = items.flatMap((item) => identityOf(item) ?? []);
  const properties = [...new Set(known.map((k) => k.property))];
  return properties
    .map((property) => {
      const values = known.filter((k) => k.property === property).map((k) => k.value);
      return property === null
        ? `{ VALUES ?f { ${values.map((v) => `wd:${v}`).join(' ')} } BIND(STRAFTER(STR(?f), "entity/") AS ?id) }`
        : `{ VALUES ?id { ${values.map((v) => `"${v}"`).join(' ')} } ?f wdt:${property} ?id. }`;
    })
    .join(' UNION ');
}

const WORKS_AT_ONCE = 12;

/**
 * Adds cast, crew, genres and public scores from Wikidata, a dozen titles to a question. Anything
 * it does not know comes back as it was.
 */
export async function addWikidataFacts(items: MediaItem[]): Promise<MediaItem[]> {
  const facts = new Map<string, Fact[]>();
  const known = items.filter((item) => identityOf(item));
  const batches: MediaItem[][] = [];
  for (let i = 0; i < known.length; i += WORKS_AT_ONCE) batches.push(known.slice(i, i + WORKS_AT_ONCE));

  const each = Object.entries(PROPERTY).map(([kind, p]) => `{ ?f wdt:${p} ?v BIND("${kind}" AS ?kind) }`);
  const services = Object.keys(SERVICES).map((p) => `(wdt:${p} "${p}")`).join(' ');
  await Promise.all(
    batches.map(async (batch) => {
      const rows = await ask(`SELECT DISTINCT ?id ?kind ?vLabel ?site ?method WHERE { ${theseWorks(batch)}
        { ${each.join(' UNION ')}
        UNION { VALUES (?p ?kind) { ${services} } ?f ?p ?v }
        UNION { ?f p:P444 ?s. ?s ps:P444 ?v; pq:P447 ?b. BIND(STRAFTER(STR(?b), "entity/") AS ?site)
          OPTIONAL { ?s pq:P459 ?m. BIND(STRAFTER(STR(?m), "entity/") AS ?method) } BIND("score" AS ?kind) } }
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul". } }`);
      for (const { id, kind, vLabel, site, method } of rows) {
        if (!id || !kind || !vLabel) continue;
        facts.set(id, [...(facts.get(id) ?? []), { kind, value: vLabel, site, method }]);
      }
    }),
  );

  return items.map((item) => {
    const found = facts.get(identityOf(item)?.value ?? '');
    return found ? applyFacts(item, found) : item;
  });
}

const pageOf = (work: string) =>
  `?page schema:about ${work}; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?title.`;

const titlesIn = (rows: Record<string, string | undefined>[]) => rows.flatMap(({ title }) => title ?? []);

/** What else the people behind these made: directors, creators and authors. The best known first. */
export async function moreFromMakersOf(items: MediaItem[], limit = 40): Promise<MediaItem[]> {
  const known = items.filter((item) => identityOf(item));
  if (known.length === 0) return [];
  const rows = await ask(`SELECT DISTINCT ?title ?fame WHERE { ${theseWorks(known)}
    ?f wdt:P57|wdt:P170|wdt:P50 ?maker. ?g wdt:P57|wdt:P170|wdt:P50 ?maker; wikibase:sitelinks ?fame.
    FILTER(?g != ?f) ${pageOf('?g')} } ORDER BY DESC(?fame) LIMIT ${limit}`);
  return worksByPage(titlesIn(rows));
}

// ─── Remakes ─────────────────────────────────────────────────────────

const REMAKE =
  /\bremake of [^.]*?\b((?:19|20)\d{2})\b[^.]*?\b(?:film|movie|series|miniseries)\s+(of the same (?:name|title)|\p{Lu}.*?)(?=[,.;(]|\s(?:which|that|written|directed|starring|by)\b|$)/u;

/** What a remake says it was made from. Wikidata often leaves this out; the first lines rarely do. */
export function remakeOf({ overview, canonicalTitle }: MediaItem): { title: string; year: number } | null {
  const match = overview?.match(REMAKE);
  if (!match) return null;
  return { title: match[2].startsWith('of the same') ? canonicalTitle : match[2], year: Number(match[1]) };
}

/** Puts the film that came first in the place of each remake. A remake whose original is unknown goes. */
export async function originalsOf(items: MediaItem[]): Promise<MediaItem[]> {
  const known = items.filter((item) => item.type === 'movie' && identityOf(item));
  const rows = known.length
    ? await ask(`SELECT DISTINCT ?id ?title WHERE { ${theseWorks(known)}
        ?f wdt:P144 ?g. ?g wdt:P31 wd:Q11424. ${pageOf('?g')} }`)
    : [];
  const sources = await worksByPage(titlesIn(rows));
  const byPage = new Map(sources.map((source) => [source.providers[0].url, source]));
  const recorded = new Map(rows.flatMap(({ id, title }) => {
    const source = title && byPage.get(pageUrl(title));
    return id && source ? [[id, source] as const] : [];
  }));

  const first = await Promise.all(
    items.map(async (item) => {
      const source = recorded.get(identityOf(item)?.value ?? '');
      if (source) return source;
      const said = remakeOf(item);
      if (!said) return item;
      const found = await searchWikipedia(`${said.title} ${said.year}`, item.type, 5);
      return found.find((hit) => hit.id !== item.id && sameWork(said, hit));
    }),
  );
  return first.flatMap((item) => item ?? []);
}

export async function worksByImdb(ids: string[]): Promise<MediaItem[]> {
  const safe = ids.filter((id) => /^tt\d+$/.test(id));
  if (safe.length === 0) return [];
  const rows = await ask(
    `SELECT ?title WHERE { VALUES ?id { ${safe.map((id) => `"${id}"`).join(' ')} } ?f wdt:P345 ?id. ${pageOf('?f')} }`,
  );
  return worksByPage(titlesIn(rows));
}
