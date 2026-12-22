import type { MediaItem } from './types';

const ROLE = { movie: 'Directed by', tv: 'Created by', book: 'By' } as const;

type Credited = Pick<MediaItem, 'type' | 'authors' | 'wikidataDirectorBio'>;

/** The first credited name: an author for books, a director or creator for the screen. */
export function creatorName(media: Credited): string | null {
  const name =
    media.type === 'book' ? media.authors?.[0] : media.wikidataDirectorBio?.split(',')[0];
  return name?.trim() || null;
}

/** "Directed by Mani Ratnam", or null when nobody is credited. */
export function creatorLine(media: Credited): string | null {
  const name = creatorName(media);
  return name && `${ROLE[media.type]} ${name}`;
}
