import type { LibraryStatus, SanctuaryIntent } from '@/shared/types';

export type MediumFilter = 'all' | 'movie' | 'tv' | 'book';
export type StatusFilter = 'all' | LibraryStatus;
export type IntentFilter = 'all' | SanctuaryIntent;
export type SortOrder = 'added' | 'rating' | 'title' | 'year';
