import type {
  BookEdition,
  CatalogWork,
  Creator,
  Experience,
  LibraryRelationship,
  Reflection,
  WorkRelation,
} from '@/shared/catalogTypes';
import { MEDIA_ID_PATTERN } from '@/shared/mediaIds';
import type {
  LibraryItem,
  MediaItem,
  Removal,
  SanctuaryIntent,
  WatchAlert,
  WeeklyDigest,
} from '@/shared/types';
import { isValidYear } from '@/shared/year';

const VALID_LIBRARY_STATUSES = new Set(['to-watch', 'watching', 'watched', 'abandoned']);
const VALID_MEDIA_TYPES = new Set(['movie', 'tv', 'book']);
const VALID_SANCTUARY_INTENTS = new Set(['keep_memory', 'revisit_this_month', 'wishlist']);

export function intentForStatus(status: LibraryItem['status']): SanctuaryIntent {
  if (status === 'watched') return 'keep_memory';
  if (status === 'watching') return 'revisit_this_month';
  return 'wishlist';
}

export function normalizeLibraryItem(item: LibraryItem): LibraryItem {
  if (!item.sanctuaryIntent) {
    item.sanctuaryIntent = intentForStatus(item.status);
  }
  return item;
}

export function isValidLibraryItem(l: unknown): l is LibraryItem {
  if (!l || typeof l !== 'object') return false;
  const item = l as Record<string, unknown>;
  // Required string fields
  if (typeof item.mediaId !== 'string' || !item.mediaId) return false;
  // Status must be a known enum value
  if (!VALID_LIBRARY_STATUSES.has(item.status as string)) return false;
  // Timestamps must be finite numbers (guards against Infinity, NaN, strings)
  if (!Number.isFinite(item.addedAt) || !Number.isFinite(item.updatedAt)) return false;
  // Optional userRating must be a number in range 1–10
  if (item.userRating !== undefined) {
    if (typeof item.userRating !== 'number' || item.userRating < 1 || item.userRating > 10) return false;
  }
  if (item.sanctuaryIntent !== undefined) {
    if (!VALID_SANCTUARY_INTENTS.has(item.sanctuaryIntent as string)) return false;
  }
  return true;
}

export function isValidMediaItem(m: unknown): m is MediaItem {
  if (!m || typeof m !== 'object') return false;
  const item = m as Record<string, unknown>;
  if (typeof item.id !== 'string' || !MEDIA_ID_PATTERN.test(item.id)) return false;
  // type must be a valid MediaType
  if (!VALID_MEDIA_TYPES.has(item.type as string)) return false;
  // year must be a finite number in a plausible range
  // Unknown year is null; pre-1800 years are valid (classic books). Legacy 0 is tolerated and normalised on write.
  if (!isValidYear(item.year)) return false;
  // Wave 4: require a non-empty title so sparse forgeries cannot land in IDB
  if (typeof item.canonicalTitle !== 'string' || item.canonicalTitle.trim().length === 0) {
    return false;
  }
  if (item.canonicalTitle.length > 500) return false;
  // ratings / providers when present must be arrays
  if (item.ratings !== undefined && !Array.isArray(item.ratings)) return false;
  if (item.providers !== undefined && !Array.isArray(item.providers)) return false;
  return true;
}

const VALID_ALERT_TYPES = new Set(['movie', 'tv', 'both', 'book']);

const VALID_WATCH_ALERT_KINDS = new Set([
  'new_release',
  'adaptation',
  'translation',
  'new_edition',
  'news',
]);

export function isValidWatchAlert(a: unknown): a is WatchAlert {
  if (!a || typeof a !== 'object') return false;
  const item = a as Record<string, unknown>;
  if (typeof item.id !== 'string' || !item.id) return false;
  if (typeof item.name !== 'string' || !item.name) return false;
  if (typeof item.enabled !== 'boolean') return false;
  if (!Number.isFinite(item.createdAt)) return false;
  if (item.type !== undefined && !VALID_ALERT_TYPES.has(item.type as string)) return false;
  if (item.genres !== undefined && !Array.isArray(item.genres)) return false;
  if (item.platforms !== undefined && !Array.isArray(item.platforms)) return false;
  if (item.keyword !== undefined && typeof item.keyword !== 'string') return false;
  if (item.authorKeyword !== undefined && typeof item.authorKeyword !== 'string') return false;
  if (item.alertTypes !== undefined) {
    if (!Array.isArray(item.alertTypes)) return false;
    if (
      !item.alertTypes.every(
        (k) => typeof k === 'string' && VALID_WATCH_ALERT_KINDS.has(k)
      )
    ) {
      return false;
    }
  }
  if (item.lastCheckedAt !== undefined && !Number.isFinite(item.lastCheckedAt)) return false;
  if (item.lastMatchAt !== undefined && !Number.isFinite(item.lastMatchAt)) return false;
  if (item.lastNotifiedMediaIds !== undefined && !Array.isArray(item.lastNotifiedMediaIds)) {
    return false;
  }
  return true;
}

export function isValidWeeklyDigest(d: unknown): d is WeeklyDigest {
  if (!d || typeof d !== 'object') return false;
  const digest = d as Record<string, unknown>;
  if (!Number.isFinite(digest.generatedAt)) return false;
  if (typeof digest.llmGenerated !== 'boolean') return false;
  if (!Array.isArray(digest.items)) return false;
  return digest.items.every((item) => {
    if (!item || typeof item !== 'object') return false;
    const entry = item as Record<string, unknown>;
    return (
      typeof entry.mediaId === 'string' &&
      typeof entry.title === 'string' &&
      typeof entry.year === 'number' &&
      VALID_MEDIA_TYPES.has(entry.type as string) &&
      typeof entry.reason === 'string' &&
      Array.isArray(entry.platforms)
    );
  });
}

export function isValidCatalogWork(w: unknown): w is CatalogWork {
  if (!w || typeof w !== 'object') return false;
  const item = w as Record<string, unknown>;
  if (typeof item.id !== 'string' || !item.id) return false;
  if (typeof item.canonicalTitle !== 'string' || !item.canonicalTitle) return false;
  if (!['movie', 'tv', 'book'].includes(item.medium as string)) return false;
  return true;
}

export function isValidBookEdition(e: unknown): e is BookEdition {
  if (!e || typeof e !== 'object') return false;
  const item = e as Record<string, unknown>;
  if (typeof item.id !== 'string' || !item.id) return false;
  if (typeof item.workId !== 'string' || !item.workId) return false;
  if (typeof item.title !== 'string' || !item.title) return false;
  return true;
}

export function isValidRelationship(r: unknown): r is LibraryRelationship {
  if (!r || typeof r !== 'object') return false;
  const item = r as Record<string, unknown>;
  if (typeof item.workId !== 'string' || !item.workId) return false;
  if (typeof item.status !== 'string') return false;
  return true;
}

export function isValidReflection(r: unknown): r is Reflection {
  if (!r || typeof r !== 'object') return false;
  const item = r as Record<string, unknown>;
  if (typeof item.id !== 'string' || !item.id) return false;
  if (typeof item.workId !== 'string' || !item.workId) return false;
  return true;
}

export function isValidExperience(e: unknown): e is Experience {
  if (!e || typeof e !== 'object') return false;
  const item = e as Record<string, unknown>;
  if (typeof item.id !== 'string' || !item.id) return false;
  if (typeof item.workId !== 'string' || !item.workId) return false;
  return true;
}

export function isValidCreator(c: unknown): c is Creator {
  if (!c || typeof c !== 'object') return false;
  const item = c as Record<string, unknown>;
  if (typeof item.id !== 'string' || !item.id) return false;
  if (typeof item.name !== 'string' || !item.name) return false;
  return true;
}

const VALID_WORK_RELATIONS = new Set([
  'adaptation_of',
  'adapted_as',
  'based_on',
  'inspired_by',
  'remake_of',
  'sequel_to',
  'prequel_to',
  'series_member',
  'companion_to',
  'same_universe',
]);

export function isValidWorkRelation(r: unknown): r is WorkRelation {
  if (!r || typeof r !== 'object') return false;
  const item = r as Record<string, unknown>;
  if (typeof item.id !== 'string' || !item.id) return false;
  if (typeof item.fromWorkId !== 'string' || !item.fromWorkId) return false;
  if (typeof item.toWorkId !== 'string' || !item.toWorkId) return false;
  if (!VALID_WORK_RELATIONS.has(item.relation as string)) return false;
  return true;
}

export function isValidRemoval(r: unknown): r is Removal {
  const row = r as Partial<Removal> | null;
  return typeof row?.mediaId === 'string' && Number.isFinite(row.at);
}
