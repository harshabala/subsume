/**
 * What every message between a page and the background carries, and what comes back.
 *
 * To add a message: add it to MessageType, then here. The compiler then asks for its handler,
 * and checks every sender. Content scripts run on other people's pages, so a handler they can
 * reach (see ALLOWED_FROM_PAGES in messages.ts) must still check its payload at runtime.
 */
import type {
  BookEdition,
  DetectionCandidate,
  Experience,
  Reflection,
  ReflectionKind,
  RelationshipStatus,
  WorkRelation,
  WorkRelationType,
} from './catalogTypes';
import type { LlmProviderCapabilities } from './llmCapabilities';
import type * as T from './types';
import type { MessageType as M } from './types';

/** Messages that say everything by their type. */
type Nothing = Record<string, never>;

export interface JoinedItem {
  library: T.LibraryItem;
  media: T.MediaItem;
}

export interface PersonSearchResult {
  id: string;
  name: string;
  knownForDepartment: string;
  profilePath: string | null;
  knownFor: Array<{ title: string; mediaType?: T.MediaType }>;
}

export interface FollowPersonRequest extends Omit<PersonSearchResult, 'id'> {
  personId: string;
  role: T.CrewRole;
}

export interface RelatedWork {
  relation: WorkRelation;
  /** What the linked work is to the one asked about. */
  label: string;
  linkedWorkId: string;
  linkedWork?: T.MediaItem;
}

export interface ResolvePosterRequest {
  strategy: 'tmdb-cdn' | 'alt-text' | 'ancestor-text';
  tmdbId?: string;
  mediaType?: 'movie' | 'tv';
  query?: string;
}

export type ResolvePageCandidateResponse =
  | {
      resolved: true;
      media: T.MediaItem;
      edition?: BookEdition;
      inLibrary: boolean;
      libraryStatus?: T.LibraryStatus;
    }
  | { resolved: false; reason: string; retryAfterMs?: number };

export interface TasteProfiles {
  profile: T.WatchProfile;
  all: T.WatchProfile;
  screen: T.WatchProfile;
  book: T.WatchProfile;
}

export interface PersonalizedPicks {
  flat: T.PersonalizedRecommendation[];
  grouped: T.RecommendationGroup[] | null;
  error?: string;
}

export interface CuratorPromptPreview {
  systemPrompt: string;
  userPrompt: string;
  tasteProfileJson: string;
  taskPrompt: string;
}

export interface ExperienceFields {
  status?: RelationshipStatus | T.LibraryStatus;
  editionId?: string;
}

export interface UpdateExperienceRequest extends ExperienceFields {
  /** One of the two is required. A workId alone means the latest experience. */
  experienceId?: string;
  workId?: string;
  progress?: Experience['progress'];
  rating?: number;
}

export interface AssertWorkRelationRequest {
  fromWorkId: string;
  toWorkId: string;
  relation: WorkRelationType;
  confidence?: 'user_asserted';
  sourceUrl?: string;
  /** Snapshots, so a work picked from a search exists once it is linked. */
  fromMedia?: T.MediaItem;
  toMedia?: T.MediaItem;
  /** Also store the edge the other way. Defaults to true. */
  alsoInverse?: boolean;
}

export type SafePreferences = Omit<
  T.UserPreferences,
  'tmdbApiKey' | 'omdbApiKey' | 'llmApiKey' | 'llmSecondaryApiKey' | 'googleBooksApiKey'
>;

export interface DriveConnection {
  connected: boolean;
  email?: string;
}

interface Exchange<Request, Response> {
  request: Request;
  response: Response;
}

type Updated = { updated: boolean };
type Opened = { success: boolean; error?: string };

export interface MessageContract {
  // Titles
  [M.GET_TITLE_DETAILS]: Exchange<T.GetTitleDetailsRequest, T.MediaItem | null>;
  [M.GET_MEDIA_ITEMS]: Exchange<T.GetMediaItemsRequest, T.MediaItem[]>;
  [M.SEARCH_TITLES]: Exchange<T.SearchTitlesRequest, T.MediaItem[]>;
  [M.DISCOVERY_SEARCH]: Exchange<T.DiscoverySearchRequest, T.MediaItem[]>;
  [M.GET_LATEST_RELEASES]: Exchange<T.GetLatestReleasesRequest, T.MediaItem[]>;

  // Works and editions
  [M.GET_WORK_DETAILS]: Exchange<
    { workId?: string; title?: string; medium?: string },
    T.MediaItem | null
  >;
  [M.SEARCH_WORKS]: Exchange<
    { query: string; medium?: T.MediaType | 'all'; limit?: number },
    { works: T.MediaItem[]; medium?: T.MediaType | 'all' }
  >;
  [M.GET_BOOK_EDITIONS]: Exchange<
    { workId: string },
    { editions: BookEdition[]; preferredEditionId: string | null }
  >;
  [M.SET_PREFERRED_EDITION]: Exchange<
    { workId: string; editionId: string },
    { updated: true; workId: string; preferredEditionId: string }
  >;
  [M.GET_RELATED_WORKS]: Exchange<
    { workId: string; enrich?: boolean },
    { related: RelatedWork[] }
  >;
  [M.ASSERT_WORK_RELATION]: Exchange<
    AssertWorkRelationRequest,
    { relation: WorkRelation; inverse?: WorkRelation; created: boolean }
  >;
  [M.SEARCH_ADAPTATION_CANDIDATES]: Exchange<
    { workId: string; limit?: number },
    {
      candidates: T.MediaItem[];
      direction: 'adapted_as' | 'adaptation_of' | null;
      sourceWorkId?: string;
      sourceTitle?: string;
    }
  >;

  // Archive
  [M.ADD_TO_LIST]: Exchange<T.AddToListRequest, T.LibraryItem>;
  [M.ADD_TO_ARCHIVE]: Exchange<
    { mediaItem?: T.MediaItem; workId?: string; status?: T.LibraryStatus },
    { added: boolean; mediaId: string }
  >;
  [M.UPDATE_STATUS]: Exchange<T.UpdateStatusRequest, Updated>;
  [M.SET_USER_RATING]: Exchange<T.SetUserRatingRequest, Updated>;
  [M.SET_USER_TAGS]: Exchange<T.SetUserTagsRequest, Updated>;
  [M.SET_USER_NOTES]: Exchange<T.SetUserNotesRequest, Updated>;
  [M.REMOVE_FROM_LIBRARY]: Exchange<T.RemoveFromLibraryRequest, { removed: boolean }>;
  [M.CHECK_LIBRARY_STATUS]: Exchange<T.CheckLibraryStatusRequest, T.CheckLibraryStatusResponse>;
  [M.CHECK_ARCHIVE_STATUS]: Exchange<
    { workId?: string; mediaId?: string },
    T.CheckLibraryStatusResponse
  >;
  [M.GET_LIBRARY]: Exchange<T.GetLibraryRequest, JoinedItem[]>;
  [M.GET_LIBRARY_PAGE]: Exchange<T.GetLibraryPageRequest, JoinedItem[]>;
  [M.GET_ARCHIVE]: Exchange<{ status?: T.LibraryStatus; type?: T.MediaType }, JoinedItem[]>;
  [M.RESTORE_DEMO_LIBRARY]: Exchange<
    Nothing,
    {
      seeded: boolean;
      mediaUpserted: number;
      libraryAdded: number;
      libraryUpdated: number;
      peopleUpserted: number;
    }
  >;

  // Reflections and experiences
  [M.ADD_REFLECTION]: Exchange<
    {
      workId: string;
      kind: ReflectionKind;
      body: string;
      title?: string;
      spoiler?: boolean;
      experienceId?: string;
      userEnteredQuote?: Reflection['userEnteredQuote'];
    },
    Reflection
  >;
  [M.GET_REFLECTIONS]: Exchange<{ workId: string }, Reflection[]>;
  [M.CREATE_EXPERIENCE]: Exchange<
    ExperienceFields & { workId: string; kind?: Experience['kind'] },
    Experience
  >;
  [M.GET_EXPERIENCES]: Exchange<{ workId: string }, Experience[]>;
  [M.UPDATE_EXPERIENCE]: Exchange<
    UpdateExperienceRequest,
    { updated: boolean; experience?: Experience | null; reason?: string }
  >;

  // Creators
  [M.SEARCH_PERSON]: Exchange<
    { query: string },
    { results?: PersonSearchResult[]; error?: string }
  >;
  [M.FOLLOW_PERSON]: Exchange<
    FollowPersonRequest,
    { success?: boolean; alreadyFollowing?: boolean }
  >;
  [M.UNFOLLOW_PERSON]: Exchange<{ personId: string }, { success: boolean }>;
  [M.GET_FILMOGRAPHY]: Exchange<
    { personId: string },
    { items: T.MediaItem[]; person: T.PersonItem | null }
  >;
  [M.SYNC_FILMOGRAPHY]: Exchange<{ personId: string }, { synced?: number; error?: string }>;
  [M.GET_ALL_PEOPLE]: Exchange<Nothing, { people: T.PersonItem[] }>;

  // Recommendations and the weekly selection
  [M.GET_RECOMMENDATIONS]: Exchange<
    T.GetRecommendationsRequest,
    T.GroupedRecommendation[] | (T.Recommendation | T.MediaItem)[]
  >;
  [M.BUILD_WATCH_PROFILE]: Exchange<Nothing, TasteProfiles>;
  [M.BUILD_TASTE_PROFILE]: Exchange<Nothing, TasteProfiles>;
  [M.GET_PERSONALIZED_RECS]: Exchange<Nothing, PersonalizedPicks>;
  [M.GET_LLM_PROVIDER_CAPABILITIES]: Exchange<Nothing, LlmProviderCapabilities>;
  [M.SUBMIT_RECOMMENDATION_FEEDBACK]: Exchange<
    T.SubmitRecommendationFeedbackRequest,
    { ok: boolean; error?: string }
  >;
  [M.GET_CURATOR_PROMPT_PREVIEW]: Exchange<Nothing, CuratorPromptPreview>;
  [M.GET_WEEKLY_DIGEST]: Exchange<Nothing, T.WeeklyDigest>;
  [M.REGENERATE_WEEKLY_DIGEST]: Exchange<Nothing, T.WeeklyDigest>;
  [M.GET_SUBSUME_DISPATCH]: Exchange<Nothing, T.WeeklyDigest>;
  [M.REGENERATE_SUBSUME_DISPATCH]: Exchange<Nothing, T.WeeklyDigest>;
  [M.GET_DISCOVERY_FEED]: Exchange<T.GetDiscoveryFeedRequest, T.DiscoveryFeed>;

  // Alerts
  [M.CREATE_WATCH_ALERT]: Exchange<T.CreateWatchAlertRequest, T.WatchAlert>;
  [M.GET_WATCH_ALERTS]: Exchange<Nothing, T.WatchAlert[]>;
  [M.DELETE_WATCH_ALERT]: Exchange<T.DeleteWatchAlertRequest, { deleted: boolean }>;
  [M.UPDATE_WATCH_ALERT]: Exchange<T.UpdateWatchAlertRequest, T.WatchAlert>;
  [M.CLEAR_NOTIFICATION_BADGE]: Exchange<Nothing, { cleared: boolean }>;

  // Settings
  [M.GET_PREFERENCES]: Exchange<Nothing, SafePreferences>;
  [M.GET_FULL_PREFERENCES]: Exchange<{ revealKeys?: boolean }, T.UserPreferences>;
  [M.SET_PREFERENCES]: Exchange<Partial<T.UserPreferences>, Updated>;
  [M.GET_FREE_DATA_SOURCE_STATUS]: Exchange<Nothing, T.FreeDataSourceStatus[]>;

  // Backup
  [M.EXPORT_LIBRARY]: Exchange<Nothing, T.ImportLibraryData>;
  /** The contents of a file the owner picked, so its shape is only known once checked. */
  [M.IMPORT_LIBRARY]: Exchange<unknown, Updated>;
  [M.IMPORT_GOODREADS_CSV]: Exchange<
    T.ImportGoodreadsCsvRequest,
    T.ImportGoodreadsCsvResponse
  >;
  [M.CONNECT_GOOGLE_DRIVE]: Exchange<Nothing, DriveConnection>;
  [M.DISCONNECT_GOOGLE_DRIVE]: Exchange<Nothing, DriveConnection & { revoked: boolean }>;
  [M.GET_DRIVE_STATUS]: Exchange<Nothing, DriveConnection>;
  [M.BACKUP_TO_DRIVE]: Exchange<Nothing, { success: boolean }>;
  [M.RESTORE_FROM_DRIVE]: Exchange<Nothing, { success: boolean }>;

  // From the pages the owner is browsing
  [M.GET_CONTENT_PREFS]: Exchange<T.GetContentPrefsRequest, T.ContentPrefs>;
  [M.GET_POSTER_PREFS]: Exchange<
    T.GetContentPrefsRequest,
    { overlaysEnabled: boolean; detectionSensitivity: T.ContentPrefs['detectionSensitivity'] }
  >;
  [M.RESOLVE_POSTER]: Exchange<
    ResolvePosterRequest,
    { match: T.PosterMatch | null; reason?: 'rate_limited' }
  >;
  [M.RESOLVE_PAGE_CANDIDATE]: Exchange<DetectionCandidate, ResolvePageCandidateResponse>;
  [M.OPEN_DETAIL]: Exchange<{ mediaId: string }, Opened>;
  [M.OPEN_CAPTURE_CANVAS]: Exchange<{ mediaId: string }, Opened>;
}

export type RequestOf<K extends M> = MessageContract[K]['request'];
export type ResponseOf<K extends M> = MessageContract[K]['response'];

/** One handler for every message. Each handler file covers its share with `satisfies`. */
export type MessageHandlers = {
  [K in M]: (
    payload: RequestOf<K>,
    sender: chrome.runtime.MessageSender,
  ) => ResponseOf<K> | Promise<ResponseOf<K>>;
};
