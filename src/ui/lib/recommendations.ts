import { sendMessage } from '@/shared/messages';
import {
  MessageType,
  isGroupedRecommendationList,
  type GroupedRecommendation,
  type MediaItem,
  type Recommendation,
} from '@/shared/types';

export type HydratedRecommendation = Recommendation & { media: MediaItem };

export interface RecommendationShelf {
  /** The archive title these grew from, or null when they stand on their own. */
  seedTitle: string | null;
  recommendations: HydratedRecommendation[];
}

/** Local picks as shelves of full titles. Picks whose record has gone are dropped. */
export async function loadRecommendationShelves(): Promise<RecommendationShelf[]> {
  const res = await sendMessage<unknown, (Recommendation | MediaItem)[] | GroupedRecommendation[]>(
    MessageType.GET_RECOMMENDATIONS,
    {},
  );
  const data = res.data ?? [];

  if (isGroupedRecommendationList(data)) {
    const groups = data as GroupedRecommendation[];
    const media = await loadMedia(groups.flatMap((g) => g.recommendations.map((r) => r.mediaId)));
    return withoutEmpty(
      groups.map((g) => ({
        seedTitle: g.seedTitle,
        recommendations: hydrate(g.recommendations, media),
      })),
    );
  }

  // A flat list can mix picks (which carry a mediaId) with whole titles from Trakt.
  const entries = data as (Recommendation | MediaItem)[];
  const picks = entries.filter((e): e is Recommendation => 'mediaId' in e);
  const titles = entries.filter((e): e is MediaItem => !('mediaId' in e) && 'id' in e);
  const media = await loadMedia(picks.map((r) => r.mediaId));
  return withoutEmpty([
    {
      seedTitle: null,
      recommendations: [
        ...hydrate(picks, media),
        ...titles.map((title) => ({
          mediaId: title.id,
          media: title,
          explanation:
            title.type === 'book' ? 'Related to books in your archive' : 'Trending on Trakt',
        })),
      ],
    },
  ]);
}

export function withoutTitle(
  shelves: RecommendationShelf[],
  mediaId: string,
): RecommendationShelf[] {
  return filterShelves(shelves, (r) => r.media.id !== mediaId);
}

export function filterShelves(
  shelves: RecommendationShelf[],
  keep: (rec: HydratedRecommendation) => boolean,
): RecommendationShelf[] {
  return withoutEmpty(
    shelves.map((shelf) => ({
      ...shelf,
      recommendations: shelf.recommendations.filter(keep),
    })),
  );
}

function withoutEmpty(shelves: RecommendationShelf[]): RecommendationShelf[] {
  return shelves.filter((shelf) => shelf.recommendations.length > 0);
}

function hydrate(
  picks: Recommendation[],
  media: ReadonlyMap<string, MediaItem>,
): HydratedRecommendation[] {
  return picks.flatMap((pick) => {
    const title = media.get(pick.mediaId);
    return title ? [{ ...pick, media: title }] : [];
  });
}

async function loadMedia(mediaIds: string[]): Promise<ReadonlyMap<string, MediaItem>> {
  if (mediaIds.length === 0) return new Map();
  const res = await sendMessage<unknown, MediaItem[]>(MessageType.GET_MEDIA_ITEMS, { mediaIds });
  return new Map((res.data ?? []).map((m) => [m.id, m]));
}
