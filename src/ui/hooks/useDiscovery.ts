import { useCallback, useEffect, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import {
  MessageType,
  type DiscoveryFeed,
  type DiscoveryFeedItem,
  type MediaItem,
  type UserPreferences,
  type WeeklyDigest,
  type WeeklyDigestItem,
} from '@/shared/types';
import type { JoinedItem } from '../components/archive/types';
import { ensureDemoLibraryIfEmpty } from '../lib/ensureDemoLibrary';
import { loadRecommendationShelves, type HydratedRecommendation } from '../lib/recommendations';

const PICK_COUNT = 6;
const WEEKLY_COUNT = 12;

export interface WeeklyPick extends WeeklyDigestItem {
  media: MediaItem;
  /** False when only the digest's own words are left, and there is nothing to open. */
  known: boolean;
}

interface Weekly {
  byModel: boolean;
  picks: WeeklyPick[];
}

function bareMedia(item: { id: string; title: string; type: MediaItem['type']; year: number }) {
  return {
    id: item.id,
    canonicalTitle: item.title,
    type: item.type,
    year: item.year || null,
    genres: [],
    ratings: [],
    providers: [],
    posterUrl: '',
  } satisfies MediaItem;
}

export function mediaFromFeedItem(item: DiscoveryFeedItem): MediaItem {
  return {
    ...bareMedia(item),
    ratings: item.rating ? [{ provider: 'tvmaze', score: item.rating, votes: 0 }] : [],
    providers: item.url
      ? [
          {
            provider: item.source === 'trakt' ? 'trakt' : 'tvmaze',
            externalId: item.id,
            url: item.url,
          },
        ]
      : [],
    posterUrl: item.posterUrl || '',
    overview: item.reason,
  };
}

async function loadWeekly(type: MessageType): Promise<Weekly | null> {
  const { data: digest } = await sendMessage<unknown, WeeklyDigest>(type, {});
  const items = digest?.items.slice(0, WEEKLY_COUNT) ?? [];
  if (!digest || items.length === 0) return null;

  const res = await sendMessage<unknown, MediaItem[]>(MessageType.GET_MEDIA_ITEMS, {
    mediaIds: items.map((item) => item.mediaId),
  });
  const media = new Map((res.data ?? []).map((m) => [m.id, m]));
  return {
    byModel: digest.llmGenerated,
    picks: items.map((item) => {
      const known = media.get(item.mediaId);
      return {
        ...item,
        known: Boolean(known),
        media: known ?? bareMedia({ ...item, id: item.mediaId }),
      };
    }),
  };
}

async function loadFeed(force: boolean): Promise<DiscoveryFeedItem[]> {
  const res = await sendMessage<unknown, DiscoveryFeed>(MessageType.GET_DISCOVERY_FEED, { force });
  const items = res.data?.items ?? [];
  if (items.length === 0) throw new Error('The live feed came back empty.');
  return items;
}

async function loadPicks(): Promise<HydratedRecommendation[]> {
  const shelves = await loadRecommendationShelves();
  return shelves.flatMap((shelf) => shelf.recommendations).slice(0, PICK_COUNT);
}

/** Everything Discovery shows. Each part loads alone, so one failure never blanks the page. */
export function useDiscovery() {
  const [loading, setLoading] = useState(true);
  const [prefs, setPrefs] = useState<UserPreferences | null>(null);
  const [library, setLibrary] = useState<JoinedItem[]>([]);
  const [picks, setPicks] = useState<HydratedRecommendation[]>([]);
  const [weekly, setWeekly] = useState<Weekly | null>(null);
  const [refreshingWeekly, setRefreshingWeekly] = useState(false);
  const [feed, setFeed] = useState<DiscoveryFeedItem[]>([]);
  const [feedFailed, setFeedFailed] = useState(false);

  const loadPrefs = useCallback(async () => {
    const res = await sendMessage<unknown, UserPreferences>(MessageType.GET_PREFERENCES, {});
    if (res.data) setPrefs(res.data);
  }, []);

  const refreshFeed = useCallback(async (force = true) => {
    setFeedFailed(false);
    try {
      setFeed(await loadFeed(force));
    } catch (err) {
      console.error('[Subsume] Discovery feed failed', err);
      setFeedFailed(true);
    }
  }, []);

  const refreshWeekly = useCallback(async () => {
    setRefreshingWeekly(true);
    try {
      setWeekly(await loadWeekly(MessageType.REGENERATE_WEEKLY_DIGEST));
    } finally {
      setRefreshingWeekly(false);
    }
  }, []);

  useEffect(() => {
    let current = true;
    const logFailure = (what: string) => (err: unknown) =>
      console.error(`[Subsume] ${what} failed to load`, err);

    void Promise.all([
      loadPrefs().catch(logFailure('Preferences')),
      ensureDemoLibraryIfEmpty().then(setLibrary).catch(logFailure('Library')),
      loadPicks().then(setPicks).catch(logFailure('Recommendations')),
      loadWeekly(MessageType.GET_WEEKLY_DIGEST)
        .then(setWeekly)
        .catch(logFailure('Weekly selection')),
      refreshFeed(false),
    ]).then(() => {
      if (current) setLoading(false);
    });
    return () => {
      current = false;
    };
  }, [loadPrefs, refreshFeed]);

  return {
    loading,
    prefs,
    loadPrefs,
    library,
    setLibrary,
    picks,
    weekly,
    refreshingWeekly,
    refreshWeekly,
    feed,
    feedFailed,
    refreshFeed,
  };
}
