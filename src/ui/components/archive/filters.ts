import { resolveSanctuaryIntent } from './constants';
import type { JoinedItem } from '@/shared/contract';
import type { IntentFilter, SortOrder, StatusFilter } from './types';

/** What narrows the archive once its titles are loaded. Medium is asked of the store instead. */
export interface ArchiveQuery {
  text: string;
  status: StatusFilter;
  intent: IntentFilter;
  tag: string;
}

export const NO_FILTERS: ArchiveQuery = { text: '', status: 'all', intent: 'all', tag: '' };

export function isFiltered(query: ArchiveQuery): boolean {
  return Boolean(
    query.text.trim() || query.tag || query.status !== 'all' || query.intent !== 'all',
  );
}

function matches({ library, media }: JoinedItem, query: ArchiveQuery): boolean {
  if (query.status !== 'all' && library.status !== query.status) return false;
  if (query.tag && !library.userTags?.includes(query.tag)) return false;
  if (query.intent !== 'all' && resolveSanctuaryIntent(library) !== query.intent) return false;
  const text = query.text.trim().toLowerCase();
  if (!text) return true;
  return [media?.canonicalTitle ?? '', ...(media?.genres ?? [])].some((s) =>
    s.toLowerCase().includes(text),
  );
}

const ORDER: Record<SortOrder, (a: JoinedItem, b: JoinedItem) => number> = {
  added: (a, b) => b.library.addedAt - a.library.addedAt,
  rating: (a, b) => (b.library.userRating ?? 0) - (a.library.userRating ?? 0),
  year: (a, b) => (b.media?.year ?? 0) - (a.media?.year ?? 0),
  title: (a, b) =>
    (a.media?.canonicalTitle ?? '').localeCompare(b.media?.canonicalTitle ?? '', undefined, {
      sensitivity: 'base',
    }),
};

export function selectItems(
  items: readonly JoinedItem[],
  query: ArchiveQuery,
  order: SortOrder,
): JoinedItem[] {
  return items.filter((item) => matches(item, query)).sort(ORDER[order]);
}
