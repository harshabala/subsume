import type { MediaItem, MediaType, StreamingInfo } from '@/shared/types';
import { getPreferences } from './storage';
import { fetchOmdbRatings, runWithConcurrency } from './omdb';
import { BoundedTtlCache } from './ttlCache';
import { TMDB_KEY_MISSING_MESSAGE } from '../shared/productCopy';

const BASE_URL = 'https://api.themoviedb.org/3';
export const POSTER_BASE_URL = 'https://image.tmdb.org/t/p/w500';

const CACHE_TTL = 1000 * 60 * 60 * 24; // 24 hours
export const MAX_CACHE_SIZE = 500;
const cache = new BoundedTtlCache<unknown>(MAX_CACHE_SIZE, CACHE_TTL);

export function clearTmdbCache(): void {
  cache.clear();
}

export function getTmdbCacheSizeForTesting(): number {
  return cache.size;
}

export function setTmdbCacheEntryForTesting(key: string, data: unknown): void {
  cache.set(key, data);
}

let tmdbApiKey: string | null = null;

export function setTmdbApiKey(key: string): void {
  tmdbApiKey = key;
  if (key && key.trim()) loadGenreMap().catch(() => {});
}

/** No TMDb key is a normal state on the free path, not a failure worth logging as an error. */
export class MissingTmdbKeyError extends Error {
  constructor() {
    super(TMDB_KEY_MISSING_MESSAGE);
    this.name = 'MissingTmdbKeyError';
  }
}

export function isMissingTmdbKeyError(err: unknown): err is MissingTmdbKeyError {
  return err instanceof MissingTmdbKeyError;
}

export async function fetchWithRetry(url: string, retries = 3, baseDelay = 500, options?: RequestInit): Promise<Response> {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new Error('Network unavailable');
      }
      const res = await fetch(url, options);
      if (res.ok) return res;
      if (res.status === 429) {
        const retryAfter = res.headers.get('Retry-After');
        const delayMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : baseDelay * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }
      if (res.status >= 500) {
        // If 503 (Service Unavailable / offline unmocked) or offline, do not back off repeatedly
        if (res.status === 503 || (typeof navigator !== 'undefined' && !navigator.onLine)) {
          return res;
        }
        const delayMs = baseDelay * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }
      return res;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw lastError;
      }
      if (attempt < retries) {
        const delayMs = baseDelay * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  }

  throw lastError || new Error(`Failed after ${retries} retries`);
}

export function makeBearerHeaders(key: string): RequestInit {
  if (!key || !key.trim()) {
    throw new Error('TMDb API key is missing or empty.');
  }
  return { headers: { Authorization: `Bearer ${key}` } };
}

export async function ensureTmdbApiKey(): Promise<string> {
  if (tmdbApiKey && tmdbApiKey.trim()) {
    return tmdbApiKey;
  }
  try {
    const prefs = await getPreferences();
    if (prefs?.tmdbApiKey && prefs.tmdbApiKey.trim()) {
      tmdbApiKey = prefs.tmdbApiKey;
      loadGenreMap().catch(() => {});
      return tmdbApiKey;
    }
  } catch {
    // Non-fatal, fallback to error below
  }
  throw new MissingTmdbKeyError();
}


interface TmdbSearchDetails {
  id: number;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string;
  genre_ids: number[];
  vote_average: number;
  vote_count: number;
}

interface TmdbSearchResult {
  page: number;
  results: TmdbSearchDetails[];
  total_results: number;
}

let GENRE_MAP: Record<number, string> = {};
let GENRE_MAP_LOADED = false;
let genreMapPromise: Promise<void> | null = null;

async function loadGenreMap(): Promise<void> {
  if (GENRE_MAP_LOADED) return;
  if (!genreMapPromise) {
    genreMapPromise = (async () => {
      try {
        const key = await ensureTmdbApiKey();
        const [movieRes, tvRes] = await Promise.all([
          fetchWithRetry(`${BASE_URL}/genre/movie/list?language=en-US`, 3, 500, makeBearerHeaders(key)),
          fetchWithRetry(`${BASE_URL}/genre/tv/list?language=en-US`, 3, 500, makeBearerHeaders(key)),
        ]);
        const movieData = await movieRes.json();
        const tvData = await tvRes.json();
        const map: Record<number, string> = {};
        for (const g of movieData.genres || []) {
          map[g.id] = g.name;
        }
        for (const g of tvData.genres || []) {
          map[g.id] = g.name;
        }
        GENRE_MAP = map;
        GENRE_MAP_LOADED = true;
      } catch (err) {
        if (!isMissingTmdbKeyError(err)) {
          console.error('[Subsume] Failed to load genre map:', err);
        }
        genreMapPromise = null;
        throw err;
      }
    })();
  }
  return genreMapPromise;
}

/**
 * Normalizes TMDB response into our app's MediaItem domain model.
 */
function mapTmdbToMediaItem(
  result: TmdbSearchDetails,
  type: MediaType
): MediaItem {
  const title = (type === 'movie' ? result.title : result.name) || 'Unknown Title';
  const releaseDate = (type === 'movie' ? result.release_date : result.first_air_date) || '';
  const parsedYear = releaseDate ? parseInt(releaseDate.substring(0, 4), 10) : NaN;
  const year = isNaN(parsedYear) ? null : parsedYear;
  
  const genres = (result.genre_ids || [])
    .map((id) => GENRE_MAP[id])
    .filter(Boolean);

  return {
    id: `tmdb_${type}_${result.id}`,
    canonicalTitle: title,
    type,
    year,
    genres,
    ratings: [
      {
        provider: 'tmdb',
        score: result.vote_average || 0,
        votes: result.vote_count || 0,
      },
    ],
    providers: [
      {
        provider: 'tmdb',
        externalId: result.id?.toString() || '',
        url: `https://www.themoviedb.org/${type}/${result.id}`,
      },
    ],
    posterUrl: result.poster_path ? `${POSTER_BASE_URL}${result.poster_path}` : '',
    backdropUrl: result.backdrop_path ? `${POSTER_BASE_URL}${result.backdrop_path}` : undefined,
    overview: result.overview || '',
  };
}

// ─── Watch Providers ─────────────────────────────────────────────────

interface TmdbProvider {
  provider_id: number;
  provider_name: string;
  logo_path?: string | null;
}

interface TmdbWatchProvidersResult {
  link?: string;
  flatrate?: TmdbProvider[];
  rent?: TmdbProvider[];
  buy?: TmdbProvider[];
}

export interface TmdbWatchProvidersResponse {
  id: number;
  results: Record<string, TmdbWatchProvidersResult>;
}

export interface MapWatchProvidersOptions {
  releaseDate?: string;
  theatricalReleaseDates?: string[];
}

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

function isRecentReleaseDate(dateStr: string, now = Date.now()): boolean {
  const parsed = new Date(dateStr);
  if (isNaN(parsed.getTime())) return false;
  const ts = parsed.getTime();
  return ts <= now && now - ts <= NINETY_DAYS_MS;
}

/**
 * Maps a TMDb watch/providers API response to StreamingInfo[].
 */
export function mapWatchProvidersResponse(
  data: TmdbWatchProvidersResponse,
  region: string,
  type: 'movie' | 'tv',
  options: MapWatchProvidersOptions = {}
): StreamingInfo[] {
  const regionData = data.results?.[region];
  if (!regionData) return [];

  const seen = new Set<string>();
  const result: StreamingInfo[] = [];

  const addProviders = (providers: TmdbProvider[] | undefined) => {
    for (const provider of providers || []) {
      const name = provider.provider_name;
      if (!name || seen.has(name)) continue;
      seen.add(name);
      result.push({
        region,
        platform: name,
        url: regionData.link,
      });
    }
  };

  addProviders(regionData.flatrate);
  addProviders(regionData.rent);
  addProviders(regionData.buy);

  if (type === 'movie') {
    const hasFlatrate = (regionData.flatrate?.length ?? 0) > 0;
    const hasRecentTheatrical = (options.theatricalReleaseDates || []).some((d) =>
      isRecentReleaseDate(d)
    );
    const releaseDateRecent = options.releaseDate
      ? isRecentReleaseDate(options.releaseDate)
      : false;

    if (!hasFlatrate && (hasRecentTheatrical || releaseDateRecent)) {
      result.unshift({
        region,
        platform: 'In Theaters',
      });
    }
  }

  return result;
}

async function fetchTheatricalReleaseDates(
  tmdbNumericId: string,
  region: string
): Promise<string[]> {
  try {
    const key = await ensureTmdbApiKey();
    const url = `${BASE_URL}/movie/${tmdbNumericId}/release_dates`;
    const res = await fetchWithRetry(url, 3, 500, makeBearerHeaders(key));
    if (!res.ok) return [];

    const data = await res.json();
    const dates: string[] = [];

    for (const entry of data.results || []) {
      if (entry.iso_3166_1 !== region) continue;
      for (const release of entry.release_dates || []) {
        if (release.type === 3 && release.release_date) {
          dates.push(release.release_date.split('T')[0]);
        }
      }
    }

    return dates;
  } catch {
    return [];
  }
}

/**
 * Fetches streaming / rental availability for a title in a given region.
 */
export async function fetchWatchProviders(
  tmdbNumericId: string,
  type: 'movie' | 'tv',
  region: string,
  options?: { releaseDate?: string }
): Promise<StreamingInfo[]> {
  const cacheKey = `watch_providers_${type}_${tmdbNumericId}_${region}`;
  const cached = cache.get(cacheKey);
  if (cached !== undefined) {
    return cached as StreamingInfo[];
  }

  try {
    const key = await ensureTmdbApiKey();
    const url = `${BASE_URL}/${type}/${tmdbNumericId}/watch/providers`;
    const res = await fetchWithRetry(url, 3, 500, makeBearerHeaders(key));
    if (!res.ok) return [];

    const data: TmdbWatchProvidersResponse = await res.json();

    let theatricalReleaseDates: string[] = [];
    if (type === 'movie') {
      theatricalReleaseDates = await fetchTheatricalReleaseDates(tmdbNumericId, region);
    }

    const mapped = mapWatchProvidersResponse(data, region, type, {
      releaseDate: options?.releaseDate,
      theatricalReleaseDates,
    });

    cache.set(cacheKey, mapped);
    return mapped;
  } catch (err) {
    console.error('[Subsume TMDB] Watch providers fetch failed', err);
    return [];
  }
}

/**
 * Attaches streamingAvailability to a MediaItem using the user's region.
 */
export async function enrichMediaWithStreaming(
  item: MediaItem,
  region?: string,
  releaseDate?: string
): Promise<MediaItem> {
  const tmdbProvider = item.providers.find((p) => p.provider === 'tmdb');
  if (!tmdbProvider?.externalId) return item;

  let effectiveRegion = region;
  if (!effectiveRegion) {
    try {
      const prefs = await getPreferences();
      effectiveRegion = prefs.region || 'US';
    } catch {
      effectiveRegion = 'US';
    }
  }

  if (item.type === 'book') return item;

  const availability = await fetchWatchProviders(
    tmdbProvider.externalId,
    item.type,
    effectiveRegion,
    { releaseDate }
  );

  return {
    ...item,
    streamingAvailability: availability,
  };
}

/**
 * Merges OMDb IMDb/RT ratings into a MediaItem without duplicating providers.
 */
export async function enrichMediaWithOmdbRatings(item: MediaItem): Promise<MediaItem> {
  if (item.type === 'book') return item;
  const omdbRatings = await fetchOmdbRatings(item.canonicalTitle, item.year ?? 0, item.type);
  if (omdbRatings.length === 0) {
    return item;
  }

  const existingProviders = new Set(item.ratings.map((rating) => rating.provider));
  const newRatings = omdbRatings.filter((rating) => !existingProviders.has(rating.provider));
  if (newRatings.length === 0) {
    return item;
  }

  return {
    ...item,
    ratings: [...item.ratings, ...newRatings],
  };
}

export async function searchTitles(
  query: string,
  type?: MediaType,
  year?: number
): Promise<MediaItem[]> {
  await loadGenreMap();
  const cacheKey = `search_multi_${query}_${type}_${year}`;
  const cachedMulti = cache.get(cacheKey);
  if (cachedMulti !== undefined) {
    return (cachedMulti as MediaItem[]) || [];
  }

  const key = await ensureTmdbApiKey();
  const authOpts = makeBearerHeaders(key);

  const searchMovie = async () => {
    let url = `${BASE_URL}/search/movie?query=${encodeURIComponent(query)}&include_adult=false&page=1`;
    if (year) url += `&primary_release_year=${year}`;
    const res = await fetchWithRetry(url, 3, 500, authOpts);
    if (!res.ok) throw new Error(`TMDb Movie API error: ${res.status}`);
    const data: TmdbSearchResult = await res.json();
    return data.results.map((r) => mapTmdbToMediaItem(r, 'movie'));
  };

  const searchTv = async () => {
    let url = `${BASE_URL}/search/tv?query=${encodeURIComponent(query)}&include_adult=false&page=1`;
    if (year) url += `&first_air_date_year=${year}`;
    const res = await fetchWithRetry(url, 3, 500, authOpts);
    if (!res.ok) throw new Error(`TMDb TV API error: ${res.status}`);
    const data: TmdbSearchResult = await res.json();
    return data.results.map((r) => mapTmdbToMediaItem(r, 'tv'));
  };

  try {
    let results: MediaItem[] = [];

    if (type === 'movie') {
      results = await searchMovie();
    } else if (type === 'tv') {
      results = await searchTv();
    } else {
      const [movies, tvShows] = await Promise.all([searchMovie(), searchTv()]);
      results = [...movies, ...tvShows];
    }

    results.sort((a, b) => {
      const aVotes = a.ratings.find((r) => r.provider === 'tmdb')?.votes || 0;
      const bVotes = b.ratings.find((r) => r.provider === 'tmdb')?.votes || 0;
      return bVotes - aVotes;
    });

    const limited = await runWithConcurrency(
      results.slice(0, 10),
      enrichMediaWithOmdbRatings,
      3
    );
    cache.set(cacheKey, limited);
    return limited;
  } catch (err) {
    console.error('[Subsume TMDB] Multi-search failed', err);
    return [];
  }
}
