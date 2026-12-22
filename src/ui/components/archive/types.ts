import type { LibraryItem, LibraryStatus, MediaItem, SanctuaryIntent } from '@/shared/types';

export interface JoinedItem {
  library: LibraryItem;
  media: MediaItem;
}

export type MediumFilter = 'all' | 'movie' | 'tv' | 'book';
export type StatusFilter = 'all' | LibraryStatus;
export type IntentFilter = 'all' | SanctuaryIntent;
export type SortOrder = 'added' | 'rating' | 'title' | 'year';
