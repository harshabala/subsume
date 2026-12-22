import type { LibraryItem, LibraryMediaPair, MediaItem } from '@/shared/types';

export const film = (id: string, more: Partial<MediaItem> = {}): MediaItem => ({
  id,
  canonicalTitle: id,
  type: 'movie',
  year: 2000,
  genres: [],
  ratings: [],
  providers: [],
  posterUrl: '',
  ...more,
});

export const entry = (mediaId: string, more: Partial<LibraryItem> = {}): LibraryItem => ({
  mediaId,
  status: 'watched',
  addedAt: 1,
  updatedAt: 1,
  ...more,
});

export const seen = (
  id: string,
  userRating: number,
  media: Partial<MediaItem> = {},
  library: Partial<LibraryItem> = {},
): LibraryMediaPair => ({ media: film(id, media), library: entry(id, { userRating, ...library }) });
