import type { Part } from './journal';

// ─── Media & Library Types ───────────────────────────────────────────

/** Screen media only (TMDb-shaped paths). */
export type ScreenMediaType = 'movie' | 'tv';

/** Screen + books. Prefer WorkMedium from catalogTypes for new code. */
export type MediaType = ScreenMediaType | 'book';

export type MediaProvider =
  | 'imdb'
  | 'tmdb'
  | 'rt'
  | 'metacritic'
  | 'trakt'
  | 'tvmaze'
  | 'openlibrary'
  | 'googlebooks'
  | 'other';

export interface MediaRating {
  provider: MediaProvider;
  score: number;
  votes?: number;
}

export interface MediaExternalId {
  provider: MediaProvider;
  externalId: string;
  url?: string;
}

export interface StreamingInfo {
  region: string;
  platform: string;
  url?: string;
}

/** Somewhere to watch, read, hear, borrow, buy, or ask about a title. */
export interface Place {
  name: string;
  url: string;
  how: 'watch' | 'read' | 'listen' | 'borrow' | 'buy' | 'ask';
}

/** Who made it. Names only. */
export interface Credits {
  directors?: string[];
  writers?: string[];
  cast?: string[];
  camera?: string[];
  composers?: string[];
}

export interface MediaItem {
  id: string;
  canonicalTitle: string;
  originalTitle?: string;
  type: MediaType;
  /** Release/first-publication year. null = unknown (never 0). Pre-1800 years are valid. */
  year: number | null;
  genres: string[];
  ratings: MediaRating[];
  providers: MediaExternalId[];
  posterUrl: string;
  backdropUrl?: string;
  overview?: string;
  runtimeMinutes?: number;
  streamingAvailability?: StreamingInfo[];
  /** Pages for this title on services and in libraries. Undefined until it has been looked up. */
  places?: Place[];
  credits?: Credits;
  /** When its credits and public scores were last looked up. */
  enrichedAt?: number;
  wikidataSummary?: string;
  wikidataDirectorBio?: string;
  /** Book-only convenience fields (also stored on CatalogWork.bookDetails). */
  authors?: string[];
  subtitle?: string;
  pageCount?: number;
  preferredEditionId?: string;
  /**
   * Optional book-alert signals from catalog providers (Open Library search).
   * Used best-effort for translation / new-edition matching; not complete.
   */
  languages?: string[];
  editionCount?: number;
  /** Series: network or streaming channel (creator line when no creator is stored). */
  network?: string;
  /**
   * Where each field of this record came from, e.g. { description: 'openlibrary:work', pageCount: 'openlibrary:edition OL7353617M' }.
   * Written at save time by the record-merge step; a field with no entry here has no recorded source.
   */
  fieldSources?: Record<string, string>;
}

export type LibraryStatus = 'to-watch' | 'watching' | 'watched' | 'abandoned';

export type SanctuaryIntent = 'keep_memory' | 'revisit_this_month' | 'wishlist';

/** Single user-rating change recorded on a library relationship. */
export interface RatingHistoryEntry {
  rating: number; // 1–10
  at: number; // timestamp ms
}

export interface LibraryItem {
  mediaId: string;
  status: LibraryStatus;
  addedAt: number;  // timestamp
  updatedAt: number;
  userRating?: number;  // 1–10
  /** Chronological rating changes (newest last); capped at 50 by SET_USER_RATING. */
  ratingHistory?: RatingHistoryEntry[];
  userTags?: string[];
  /** The journal text. */
  notes?: string;
  /** What worked and what did not; see shared/journal.ts. */
  loved?: Part[];
  missed?: Part[];
  /** Whether they would watch or read it again. */
  again?: boolean;
  /** One of the titles Subsume starts with, untouched by the owner. */
  sample?: boolean;

  // Compatibility properties
  id?: string;
  tmdbId?: number;
  mediaType?: 'movie' | 'tv';
  title?: string;
  posterPath?: string | null;
  releaseYear?: number;
  directorNames?: string[];

  // Upgraded Sanctuary architecture (v2.1)
  sanctuaryIntent?: SanctuaryIntent;
  emotionalRecall?: string; // "What stayed with you?" hero prompt
  qualitativeNotes?: string; // Extended prose
  scriptParallels?: string[]; // Screenplay dialogue echoes
  originalScreenplaySparks?: string; // Story ideas
  contemplatedAt?: number;
  atmosphere?: string;
  lingeringThought?: string;

  // Emotional spectrum metrics (0-100)
  awe?: number;
  melancholy?: number;
  tension?: number;
  warmth?: number;

  /** Book-only: preferred physical/digital edition for this relationship. */
  preferredEditionId?: string;
}

export interface LibraryMediaPair {
  library: LibraryItem;
  media: MediaItem;
}

export type CrewRole = 
  'director' | 'writer' | 'cinematographer' | 'actor' | 
  'composer' | 'producer' | 'editor';

export interface PersonItem {
  id: string;               // TMDb person ID as string
  name: string;
  role: CrewRole;
  profileImageUrl?: string;
  biography?: string;
  knownFor: string[];       // top 3 canonical title strings
  filmographyIds: string[]; // MediaItem IDs
  followedAt: number;
  lastSyncedAt: number;
}

// ─── User Preferences ────────────────────────────────────────────────

export type LLMProvider = 'openai' | 'anthropic' | 'gemini';
export type ThemePreference = 'dark' | 'light' | 'system';

/** Older installs may hold more fields than these. They are kept, and ignored. */
export interface UserPreferences {
  theme?: ThemePreference;
  /** Where to look for streaming, as a country code. */
  region: string;
  hoverCardsEnabled: boolean;
  disabledDomains: string[];
  llmProvider?: LLMProvider;
  llmApiKey?: string;
  /** Chosen from what the key can use. Empty means the provider's newest. */
  llmModel?: string;
  /** Lets the AI read the journal text, not only the ratings. */
  llmReadsNotes?: boolean;
  llmSecondaryApiKey?: string;
  tmdbApiKey?: string;
  omdbApiKey?: string;
  googleBooksApiKey?: string;
}

// ─── Message Types ───────────────────────────────────────────────────

export enum MessageType {
  // The shelf
  GET_SHELF = 'GET_SHELF',
  GET_PICKS = 'GET_PICKS',
  DISMISS_PICK = 'DISMISS_PICK',
  GET_TITLE = 'GET_TITLE',
  SEARCH = 'SEARCH',

  // The journal
  KEEP = 'KEEP',
  SAVE_ENTRY = 'SAVE_ENTRY',
  REMOVE = 'REMOVE',
  PUT_BACK = 'PUT_BACK',
  GET_REFLECTIONS = 'GET_REFLECTIONS',

  // From the pages the owner is browsing
  GET_CONTENT_PREFS = 'GET_CONTENT_PREFS',
  KNOWN_TITLE = 'KNOWN_TITLE',
  CHECK_TITLE = 'CHECK_TITLE',
  KEEP_FROM_PAGE = 'KEEP_FROM_PAGE',
  UNDO_KEEP = 'UNDO_KEEP',
  OPEN_TITLE = 'OPEN_TITLE',

  // Settings
  GET_PREFERENCES = 'GET_PREFERENCES',
  SET_PREFERENCES = 'SET_PREFERENCES',
  LIST_AI_MODELS = 'LIST_AI_MODELS',

  // Moving and keeping the archive
  EXPORT_LIBRARY = 'EXPORT_LIBRARY',
  IMPORT_LIBRARY = 'IMPORT_LIBRARY',
  IMPORT_GOODREADS_CSV = 'IMPORT_GOODREADS_CSV',
  ADD_SAMPLES = 'ADD_SAMPLES',
  CLEAR_SAMPLES = 'CLEAR_SAMPLES',
  CONNECT_GOOGLE_DRIVE = 'CONNECT_GOOGLE_DRIVE',
  DISCONNECT_GOOGLE_DRIVE = 'DISCONNECT_GOOGLE_DRIVE',
  GET_SYNC_STATUS = 'GET_SYNC_STATUS',
  SYNC_NOW = 'SYNC_NOW',
}

/** What the recommender makes of a title. */
export interface TasteRead {
  /** What the owner would probably give it, out of 10. */
  score: number;
  /** False until there are enough ratings to be about them. */
  personal: boolean;
  reason: string;
  /** The rated title the reason points to. */
  because?: { mediaId: string; title: string; rating: number };
}

export interface ShelfItem extends LibraryMediaPair {
  taste: TasteRead;
}

export interface Shelf {
  /** Unseen, the best match first. Anything half finished leads. */
  next: ShelfItem[];
  /** Finished or given up on, newest first. */
  seen: ShelfItem[];
  /** How many ratings the taste rests on. */
  rated: number;
  samples: number;
}

export interface Pick {
  media: MediaItem;
  taste: TasteRead;
}

export interface Picks {
  items: Pick[];
  from: 'ai' | 'taste';
  /** Why the AI could not be asked, when it was meant to be. */
  problem?: string;
}

/** A change to one journal entry. A field left out stays as it was; null clears it. */
export interface EntryChange {
  status?: LibraryStatus;
  rating?: number | null;
  loved?: Part[];
  missed?: Part[];
  again?: boolean | null;
  notes?: string;
}

/** Everything taken out with a title, so it can be put back. */
export interface RemovedEntry {
  library: LibraryItem;
  reflections: import('./catalogTypes').Reflection[];
}

/** What a page says a title is. It never includes the page's address. */
export interface SpottedTitle {
  title: string;
  year?: number;
  type?: MediaType;
  isbn?: string;
  author?: string;
}

/** All a page's script is told about an entry. */
export interface PageEntry {
  mediaId: string;
  title: string;
  status: LibraryStatus;
  rating?: number;
}

export interface ContentPrefs {
  hoverEnabled: boolean;
}

export type SyncState = 'off' | 'syncing' | 'synced' | 'waiting' | 'sign-in' | 'failed';

export interface SyncStatus {
  state: SyncState;
  /** When both copies last agreed. */
  at?: number;
  email?: string;
  problem?: string;
}

/**
 * Library backup payload.
 * - v1 (legacy): no schemaVersion; library/media/people arrays
 * - v2: multi-medium export with works/relationships/reflections + legacy arrays
 * Never includes API keys.
 */
export interface ImportLibraryData {
  /** 2 = multi-medium SubsumeExportV2 shape. Omitted = legacy v1. */
  schemaVersion?: number;
  exportedAt?: number;

  // Legacy cinema stores (always preferred for round-trip of movies/TV)
  library?: LibraryItem[];
  media?: MediaItem[];
  people?: PersonItem[];
  alerts?: WatchAlert[];
  weeklyDigest?: WeeklyDigest;

  // Multi-medium catalog (v2+)
  works?: import('./catalogTypes').CatalogWork[];
  bookEditions?: import('./catalogTypes').BookEdition[];
  relationships?: import('./catalogTypes').LibraryRelationship[];
  experiences?: import('./catalogTypes').Experience[];
  reflections?: import('./catalogTypes').Reflection[];
  creators?: import('./catalogTypes').Creator[];
  /** Cross-medium links (adaptation_of, companion_to, …). User-owned. */
  workRelations?: import('./catalogTypes').WorkRelation[];

  /** When each title was taken out, so another device does not bring it back. */
  removed?: Removal[];
}

export interface Removal {
  mediaId: string;
  at: number;
}

/**
 * One-shot Goodreads CSV import request.
 * Prefer `csvText` from a local file read; parsing is pure (no LLM).
 * Optional pre-parsed `rows` for tests / chunked UI.
 */
export interface ImportGoodreadsCsvRequest {
  /** Full CSV file contents (local parse only). */
  csvText?: string;
  /** Override default batch cap (tests only; production UI uses default). */
  cap?: number;
}

export interface ImportGoodreadsCsvRowResult {
  rowIndex: number;
  title: string;
  ok: boolean;
  mediaId?: string;
  status?: LibraryStatus;
  error?: string;
}

export interface ImportGoodreadsCsvResponse {
  imported: number;
  skipped: number;
  failed: number;
  truncated: boolean;
  totalDataRows: number;
  processed: number;
  results: ImportGoodreadsCsvRowResult[];
  warnings: string[];
}

/** Explicit v2 export shape (schemaVersion always 2). */
export type SubsumeExportV2 = ImportLibraryData & {
  schemaVersion: 2;
  exportedAt: number;
};

// ─── Weekly Digest Types ─────────────────────────────────────────────

/** Citation attached when a dispatch item used web search. */
export interface DigestCitation {
  url: string;
  title?: string;
}

export interface WeeklyDigestItem {
  mediaId: string;
  title: string;
  year: number;
  type: MediaType;
  reason: string;
  platforms: string[];
  /** How this pick was discovered. Catalog-only unless web path ran with capability. */
  discoveryMode?: 'catalog' | 'web_grounded';
  /** Present only when discoveryMode is web_grounded and search returned sources. */
  citations?: DigestCitation[];
}

export interface WeeklyDigest {
  generatedAt: number;
  items: WeeklyDigestItem[];
  llmGenerated: boolean;
}

// ─── Watch Alert Types ─────────────────────────────────────────────────

/**
 * Alert kind filter (ReleaseAlert conceptually; WatchAlert name kept for compatibility).
 * Book translation/new_edition matching is best-effort from provider signals only.
 */
export type WatchAlertKind =
  | 'new_release'
  | 'adaptation'
  | 'translation'
  | 'new_edition'
  | 'news';

export interface WatchAlert {
  id: string;
  name: string;
  /** Screen: movie|tv|both. Books: book. */
  type?: 'movie' | 'tv' | 'both' | 'book';
  genres?: string[];  // TMDb genre IDs (screen)
  platforms?: string[]; // TMDb provider IDs (screen)
  keyword?: string;  // title must contain
  /** Book alerts: match author name substring */
  authorKeyword?: string;
  /**
   * Optional kinds to match. Omitted/empty = no kind filter.
   * For books, translation/new_edition use language/edition signals when available.
   */
  alertTypes?: WatchAlertKind[];
  createdAt: number;
  lastCheckedAt?: number;
  lastMatchAt?: number;
  lastNotifiedMediaIds?: string[];
  enabled: boolean;
}

// ─── Generic Message Envelope ────────────────────────────────────────

export interface ExtensionMessage<T = unknown> {
  type: MessageType;
  payload: T;
}

export interface ExtensionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

/** Sent from the background to every open page of Subsume. */
export type BroadcastMessage = { type: 'SHELF_CHANGED' } | { type: 'SYNC_CHANGED'; status: SyncStatus };
